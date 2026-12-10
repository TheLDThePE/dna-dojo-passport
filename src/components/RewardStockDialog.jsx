import { useState } from 'react'
import { getRewardStock } from '../api/rewardApi'
import { errorText } from '../lib/errorText'
import Modal from './Modal'
import PinPad from './PinPad'

const PIN_LENGTH = 6

// หน้าต่างดูสต็อกของรางวัลสำหรับเจ้าหน้าที่/Admin: กรอกรหัสเจ้าหน้าที่ 6 หลัก (ตัวเดียวกับที่ใช้แลกรางวัล) ทุกครั้งที่เปิดดู
export default function RewardStockDialog({ empNo, pin, onClose }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState(null)

  async function submit(next) {
    setBusy(true)
    setError('')
    const r = await getRewardStock(empNo, pin, next)
    setBusy(false)
    setCode('')
    if (r.ok) setItems(r.items)
    else setError(errorText(r))
  }

  function handle(next) {
    setCode(next)
    if (next.length === PIN_LENGTH && !busy) submit(next)
  }

  if (items) {
    const groups = [
      { kind: 'ITEM', title: 'ของที่ระลึก' },
      { kind: 'GIFT_CARD', title: 'Gift card' },
    ]
    return (
      <Modal title="สต็อกของรางวัล" onClose={onClose}>
        <div className="mt-3 space-y-4">
          {groups.map((g) => {
            const rows = items.filter((i) => i.kind === g.kind)
            if (!rows.length) return null
            return (
              <table key={g.kind} className="w-full text-sm">
                <caption className="pb-1 text-left text-xs font-bold text-slate-500">{g.title}</caption>
                <thead>
                  <tr className="text-xs text-slate-500">
                    <th className="py-1 text-left font-medium">รายการ</th>
                    <th className="w-[4.5rem] py-1 text-right font-medium">ทั้งหมด</th>
                    <th className="w-[4.5rem] py-1 text-right font-medium">แลกแล้ว</th>
                    <th className="w-[4.5rem] py-1 text-right font-medium">เหลือ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((i) => (
                    <tr key={i.code}>
                      <td className="py-2 pr-2 font-medium">{i.name}</td>
                      <td className="w-[4.5rem] py-2 text-right tabular-nums text-slate-500">{i.stock_total}</td>
                      <td className="w-[4.5rem] py-2 text-right tabular-nums text-slate-500">{i.claimed}</td>
                      <td
                        className={`w-[4.5rem] py-2 text-right text-base font-extrabold tabular-nums ${
                          i.remaining <= 0 ? 'text-red-600' : 'text-ink'
                        }`}
                      >
                        {i.remaining <= 0 ? 'หมด' : i.remaining}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          })}
        </div>
        <button type="button" onClick={onClose} className="mt-5 w-full rounded-xl bg-ink py-3 text-base font-bold text-white">
          ปิด
        </button>
      </Modal>
    )
  }

  return (
    <Modal title="ดูสต็อกของรางวัล" onClose={onClose} busy={busy}>
      <p className="mt-1 text-sm text-slate-500">สำหรับเจ้าหน้าที่/ผู้ดูแล กรอกรหัสเจ้าหน้าที่ 6 หลัก</p>
      <div className="mt-5">
        <PinPad value={code} onChange={handle} length={PIN_LENGTH} disabled={busy} />
      </div>
      <p role="alert" className="mt-4 min-h-5 text-center text-sm text-red-600">
        {busy ? 'กำลังตรวจสอบ…' : error}
      </p>
      <button
        type="button"
        onClick={onClose}
        disabled={busy}
        className="mt-2 w-full rounded-xl bg-slate-100 py-3 text-base font-bold text-slate-700 disabled:opacity-50"
      >
        ยกเลิก
      </button>
    </Modal>
  )
}
