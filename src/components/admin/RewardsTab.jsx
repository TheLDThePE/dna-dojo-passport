import { useEffect, useState } from 'react'
import { adminAdjustRewardStock, adminListRewards } from '../../api/adminApi'
import { errorText } from '../../lib/errorText'
import RewardStaffSection from './RewardStaffSection'
import { btnGhost, btnPrimary, card, inputCls, Notice } from './ui'

const GROUPS = [
  { kind: 'ITEM', title: 'ของที่ระลึก', unit: 'ชิ้น' },
  { kind: 'GIFT_CARD', title: 'Gift card', unit: 'ใบ' },
]

export default function RewardsTab({ pw, fail }) {
  const [rows, setRows] = useState(null)
  const [notice, setNotice] = useState(null)
  const [amounts, setAmounts] = useState({}) // { รหัสรางวัล: ข้อความที่พิมพ์ }
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    adminListRewards(pw).then((r) => {
      if (ignore || fail(r)) return
      if (!r.ok) return setNotice({ type: 'error', text: errorText(r, 'admin') })
      setRows(r.rows)
    })
    return () => {
      ignore = true
    }
  }, [pw, fail, reloadKey])

  async function adjust(item, sign) {
    const n = Number(amounts[item.code])
    if (!Number.isInteger(n) || n <= 0) {
      return setNotice({ type: 'error', text: 'ใส่จำนวนเป็นตัวเลขจำนวนเต็มมากกว่า 0' })
    }
    setBusy(true)
    setNotice(null)
    const r = await adminAdjustRewardStock(pw, item.code, sign * n)
    setBusy(false)
    if (fail(r)) return
    if (!r.ok) return setNotice({ type: 'error', text: errorText(r, 'admin') })
    setNotice({
      type: 'ok',
      text: `${sign > 0 ? 'เพิ่ม' : 'ลด'} ${item.name} ${n} → จำนวนทั้งหมด ${r.stock_total} (เหลือ ${r.remaining})`,
    })
    setAmounts((a) => ({ ...a, [item.code]: '' }))
    setReloadKey((k) => k + 1)
  }

  return (
    <div className="space-y-4">
      <Notice notice={notice} />
      {!rows && !notice && <p className="py-6 text-center text-sm text-slate-500">กำลังโหลด…</p>}

      {rows &&
        GROUPS.map((g) => {
          const list = rows.filter((r) => r.kind === g.kind)
          if (!list.length) return null
          const left = list.reduce((s, r) => s + r.remaining, 0)
          return (
            <section key={g.kind} className={card}>
              <h3 className="text-sm font-bold">
                {g.title}
                <span className="ml-2 text-xs font-medium text-slate-400">
                  คงเหลือรวม {left} {g.unit}
                </span>
              </h3>
              <ul className="mt-2 divide-y divide-slate-100">
                {list.map((r) => (
                  <li key={r.code} className="py-3">
                    <p className="text-sm font-semibold">{r.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      ทั้งหมด {r.stock_total} · แลกแล้ว {r.claimed} · เหลือ{' '}
                      <b className={r.remaining <= 0 ? 'text-red-600' : 'text-ink'}>{r.remaining <= 0 ? 'หมด' : r.remaining}</b>
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        value={amounts[r.code] ?? ''}
                        onChange={(e) => setAmounts({ ...amounts, [r.code]: e.target.value })}
                        placeholder="จำนวน"
                        aria-label={`จำนวนที่จะเพิ่มหรือลดของ ${r.name}`}
                        className={`${inputCls} min-w-0 flex-1`}
                      />
                      <button type="button" disabled={busy || !amounts[r.code]} onClick={() => adjust(r, 1)} className={btnPrimary}>
                        เพิ่ม
                      </button>
                      <button type="button" disabled={busy || !amounts[r.code]} onClick={() => adjust(r, -1)} className={btnGhost}>
                        ลด
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

      {rows && (
        <p className="px-1 text-xs leading-relaxed text-slate-400">
          เพิ่ม = ได้งบ/ของมาเพิ่ม · ลด = แก้กรณีใส่ผิด (ลดต่ำกว่าจำนวนที่แลกไปแล้วไม่ได้) การเปลี่ยนมีผลทันทีที่หน้า Award ของพนักงาน
        </p>
      )}

      <RewardStaffSection pw={pw} fail={fail} />
    </div>
  )
}
