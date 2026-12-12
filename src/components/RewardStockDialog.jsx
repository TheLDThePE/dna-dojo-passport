import { useEffect, useEffectEvent, useState } from 'react'
import { errorText } from '../lib/errorText'
import Modal from './Modal'

// หน้าต่างดูสต็อกของรางวัล (หน้า Redeem ของเจ้าหน้าที่)
export default function RewardStockDialog({ load, onClose }) {
  const [error, setError] = useState('')
  const [items, setItems] = useState(null)

  const fetchStock = useEffectEvent(load)
  useEffect(() => {
    let ignore = false
    fetchStock().then((r) => {
      if (ignore) return
      if (r.ok) setItems(r.items)
      else setError(errorText(r, 'redeem'))
    })
    return () => {
      ignore = true
    }
  }, [])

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
    <Modal title="สต็อกของรางวัล" onClose={onClose}>
      <p role="status" className={`mt-4 text-center text-sm ${error ? 'text-red-600' : 'text-slate-500'}`}>
        {error || 'กำลังโหลด…'}
      </p>
      <button type="button" onClick={onClose} className="mt-5 w-full rounded-xl bg-slate-100 py-3 text-base font-bold text-slate-700">
        ปิด
      </button>
    </Modal>
  )
}
