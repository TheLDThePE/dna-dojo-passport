import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, Gift, Lock, Package, Trophy } from 'lucide-react'
import { claimReward, getRewards } from '../api/rewardApi'
import { errorText } from '../lib/errorText'
import { loadSession } from '../lib/session'
import { rewardImageUrl } from '../lib/supabase'
import Modal from '../components/Modal'
import PinPad from '../components/PinPad'
import RewardStockDialog from '../components/RewardStockDialog'

const PIN_LENGTH = 6
const card = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200'

const claimedAtFormatter = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const formatClaimedAt = (iso) => (iso ? claimedAtFormatter.format(new Date(iso)) : '')

function RewardImage({ file, alt }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null // ยังไม่ได้อัปโหลดรูป: ซ่อนไว้ ใช้งานได้ตามปกติ
  return (
    <img
      src={rewardImageUrl(file)}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="mb-3 block max-h-44 w-full rounded-xl bg-slate-50 object-contain"
    />
  )
}

function reasonText(item, data) {
  switch (item.reason) {
    case 'NOT_ALL_PASSED':
      return `ต้องผ่านครบ ${data.stations_total} สถานีก่อน`
    case 'LOW_POINTS':
      return `ต้องมี ${item.min_points} คะแนน (ขาดอีก ${Math.max(0, item.min_points - data.total_points)})`
    case 'SOLD_OUT':
      return 'หมดแล้ว'
    default:
      return ''
  }
}

export default function AwardPage() {
  const [session] = useState(loadSession)
  const authed = Boolean(session.empNo && session.pin)

  const [data, setData] = useState(null) // null = กำลังโหลด, ไม่ใช่ null = ผลของ getRewards
  const [tryKey, setTryKey] = useState(0)
  const [picked, setPicked] = useState('')
  const [step, setStep] = useState(null) // null | 'confirm' | 'staff'
  const [staffCode, setStaffCode] = useState('')
  const [sending, setSending] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [showStock, setShowStock] = useState(false) // หน้าต่างดูสต็อก (เจ้าหน้าที่/Admin กรอกรหัสเจ้าหน้าที่)

  useEffect(() => {
    if (!authed) return undefined
    let ignore = false
    getRewards(session.empNo, session.pin).then((r) => {
      if (!ignore) setData(r)
    })
    return () => {
      ignore = true
    }
  }, [authed, session.empNo, session.pin, tryKey])

  function reload() {
    setData(null)
    setTryKey((k) => k + 1)
  }

  function closeDialog() {
    setStep(null)
    setStaffCode('')
    setClaimError('')
  }

  async function submitStaffCode(code) {
    setSending(true)
    setClaimError('')
    const r = await claimReward(session.empNo, session.pin, picked, code)
    setSending(false)
    setStaffCode('')
    if (r.ok) {
      setData((d) => ({ ...d, claim: r.claim }))
      closeDialog()
      return
    }
    if (r.error === 'OUT_OF_STOCK' || r.error === 'ALREADY_CLAIMED' || r.error === 'NOT_ELIGIBLE') {
      closeDialog()
      setPicked('')
      reload() // สถานะบนจอเก่าไปแล้ว โหลดใหม่ (ข้อความอธิบายแสดงผ่านสถานะของรายการ)
      return
    }
    setClaimError(errorText(r))
  }

  function handleStaffCode(next) {
    setStaffCode(next)
    if (next.length === PIN_LENGTH && !sending) submitStaffCode(next)
  }

  // ---------- หน้าจอ ----------
  if (!authed) {
    return (
      <div className="space-y-4 px-4 pt-4">
        <section className={card}>
          <h2 className="text-lg font-bold">ต้องเข้าสู่ระบบก่อน</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            กลับไปที่ Passport แล้วใส่รหัสพนักงานและ PIN จากนั้นกลับมาดูรางวัลที่หน้านี้
          </p>
        </section>
        <Link to="/passport" className="text-sm font-medium text-blue-700">
          ← ไปที่ Passport
        </Link>
      </div>
    )
  }

  if (data === null) {
    return <p className="p-8 text-center text-sm text-slate-500">กำลังโหลดรางวัล…</p>
  }

  if (!data.ok) {
    const auth = ['INVALID_CREDENTIALS', 'LOCKED', 'NOT_REGISTERED'].includes(data.error)
    return (
      <div className="space-y-4 px-4 pt-4">
        <section className={card}>
          <h2 className="text-lg font-bold">{auth ? 'เข้าสู่ระบบใหม่' : 'โหลดข้อมูลรางวัลไม่ได้'}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {errorText(data)}
            {auth ? ' กลับไปที่ Passport เพื่อเข้าสู่ระบบอีกครั้ง' : ''}
          </p>
          {!auth && (
            <button
              type="button"
              onClick={reload}
              className="mt-4 w-full rounded-xl bg-ink py-3 text-base font-bold text-white"
            >
              ลองอีกครั้ง
            </button>
          )}
        </section>
      </div>
    )
  }

  const items = data.items
  const goodsItems = items.filter((i) => i.kind === 'ITEM')
  const giftItems = items.filter((i) => i.kind === 'GIFT_CARD')
  const pickedItem = items.find((i) => i.code === picked)
  const need = items.length ? Math.min(...items.map((i) => i.min_points)) : 0
  const giftNeed = giftItems.length ? Math.min(...giftItems.map((i) => i.min_points)) : 0

  const stockButton = (
    <button
      type="button"
      onClick={() => setShowStock(true)}
      aria-label="ดูสต็อกของรางวัล (เจ้าหน้าที่)"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 ring-1 ring-slate-200 transition active:bg-slate-100"
    >
      <Package size={18} aria-hidden="true" />
    </button>
  )
  const stockDialog = showStock && (
    <RewardStockDialog empNo={session.empNo} pin={session.pin} onClose={() => setShowStock(false)} />
  )

  // ---------- แลกแล้ว ----------
  if (data.claim) {
    return (
      <div className="space-y-4 px-4 pt-4">
        <section className="rounded-2xl bg-green-50 p-5 text-center shadow-sm ring-1 ring-green-200">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-pass text-white">
            <CircleCheck size={30} aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-green-900">แลกรางวัลแล้ว</h2>
          <p className="mt-3 text-xl font-extrabold text-ink">{data.claim.item_name}</p>
          <p className="mt-1 text-sm text-slate-600">เมื่อ {formatClaimedAt(data.claim.claimed_at)} น.</p>
        </section>
        <section className={card}>
          <p className="text-sm leading-relaxed text-slate-600">
            คุณแลกรางวัลไปแล้ว <b>แลกได้ 1 อย่างเท่านั้น</b> และจะ <b>กด Restart ไม่ได้อีก</b> คะแนนและอันดับของคุณไม่เปลี่ยนแปลง
          </p>
        </section>
        <div className="flex justify-end">{stockButton}</div>
        {stockDialog}
      </div>
    )
  }

  // ---------- เลือกรางวัล ----------
  const canAny = items.some((i) => i.can_claim)
  const optionCard = (item) => {
    const selected = picked === item.code
    return (
      <label
        key={item.code}
        className={`flex items-center gap-3 rounded-xl border-2 p-3 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 ${
          item.can_claim ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
        } ${selected ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}
      >
        <input
          type="radio"
          name="reward"
          value={item.code}
          checked={selected}
          disabled={!item.can_claim}
          onChange={() => setPicked(item.code)}
          className="sr-only"
        />
        <span
          aria-hidden="true"
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
          }`}
        >
          {selected ? <CircleCheck size={14} /> : !item.can_claim ? <Lock size={12} className="text-slate-400" /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug">{item.name}</span>
          {!item.can_claim && (
            <span className="mt-0.5 block text-xs text-slate-500">{reasonText(item, data)}</span>
          )}
        </span>
      </label>
    )
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <section className={card}>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-gold ring-1 ring-amber-200">
            <Trophy size={26} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">LDNA DOJO REWARDS</h2>
            <p className="text-sm text-slate-500">เลือกแลกได้ 1 อย่างเท่านั้น แลกกับเจ้าหน้าที่</p>
          </div>
          {stockButton}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-slate-50 py-3 ring-1 ring-slate-200">
            <dt className="text-xs text-slate-500">คะแนนรวมของคุณ</dt>
            <dd className="text-2xl font-extrabold text-ink">{data.total_points}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 py-3 ring-1 ring-slate-200">
            <dt className="text-xs text-slate-500">ผ่านแล้ว</dt>
            <dd className="text-2xl font-extrabold text-ink">
              {data.passed_count}/{data.stations_total}
            </dd>
          </div>
        </dl>
        <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
          <li className="flex items-center gap-2">
            <CircleCheck size={16} className={data.all_passed ? 'text-pass' : 'text-slate-300'} aria-hidden="true" />
            ผ่านครบทุกสถานี
          </li>
          {goodsItems.length > 0 && (
            <li className="flex items-center gap-2">
              <CircleCheck size={16} className={data.total_points >= need ? 'text-pass' : 'text-slate-300'} aria-hidden="true" />
              คะแนนรวม {need} ขึ้นไป: เลือกของที่ระลึก 1 ชิ้น
            </li>
          )}
          {giftItems.length > 0 && (
            <li className="flex items-center gap-2">
              <CircleCheck size={16} className={data.total_points >= giftNeed ? 'text-pass' : 'text-slate-300'} aria-hidden="true" />
              คะแนนรวม {giftNeed} ขึ้นไป: แลก Gift card ได้
            </li>
          )}
        </ul>
      </section>

      {goodsItems.length > 0 && (
        <section className={card}>
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Gift size={18} aria-hidden="true" />
            ของที่ระลึก (เลือก 1 ชิ้น)
          </h3>
          <RewardImage file="items.png" alt="ของที่ระลึก" />
          <div className="space-y-2.5">{goodsItems.map(optionCard)}</div>
        </section>
      )}

      {giftItems.length > 0 && (
        <section className="rounded-2xl bg-ink p-5 text-white shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Gift size={18} aria-hidden="true" />
            Special Score Bonus
          </h3>
          <RewardImage file="giftcard.png" alt="Gift card" />
          <div className="space-y-2.5 text-ink">{giftItems.map(optionCard)}</div>
        </section>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <button
          type="button"
          disabled={!pickedItem?.can_claim}
          onClick={() => setStep('confirm')}
          className="w-full rounded-xl bg-pass py-3 text-base font-bold text-white transition active:scale-[0.99] disabled:opacity-40"
        >
          {pickedItem ? `แลก: ${pickedItem.name}` : canAny ? 'เลือกรางวัลที่ต้องการ' : 'ยังแลกรางวัลไม่ได้'}
        </button>
      </div>

      {step === 'confirm' && pickedItem && (
        <Modal title="ยืนยันการแลกรางวัล" onClose={closeDialog}>
          <p className="mt-2 text-lg font-bold text-ink">{pickedItem.name}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>แลกได้ <b>1 อย่างเท่านั้น</b> แลกแล้วเปลี่ยนไม่ได้</li>
            <li>แลกแล้วจะ <b>กด Restart ไม่ได้อีก</b></li>
            <li>คะแนนและอันดับของคุณไม่เปลี่ยน</li>
            <li>ส่งมือถือให้ <b>เจ้าหน้าที่</b> กรอกรหัสเพื่อยืนยัน</li>
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" onClick={closeDialog} className="rounded-xl bg-slate-100 py-3 text-base font-bold text-slate-700">
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => setStep('staff')}
              className="rounded-xl bg-pass py-3 text-base font-bold text-white"
            >
              ต่อไป
            </button>
          </div>
        </Modal>
      )}

      {step === 'staff' && pickedItem && (
        <Modal title="เจ้าหน้าที่กรอกรหัสยืนยัน" onClose={closeDialog} busy={sending}>
          <p className="mt-1 text-sm text-slate-500">รหัสเจ้าหน้าที่ 6 หลัก · แลก: {pickedItem.name}</p>
          <div className="mt-5">
            <PinPad value={staffCode} onChange={handleStaffCode} length={PIN_LENGTH} disabled={sending} />
          </div>
          <p role="alert" className="mt-4 min-h-5 text-center text-sm text-red-600">
            {sending ? 'กำลังบันทึก…' : claimError}
          </p>
          <button
            type="button"
            onClick={closeDialog}
            disabled={sending}
            className="mt-2 w-full rounded-xl bg-slate-100 py-3 text-base font-bold text-slate-700 disabled:opacity-50"
          >
            ยกเลิก
          </button>
        </Modal>
      )}

      {stockDialog}
    </div>
  )
}
