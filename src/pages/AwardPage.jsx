import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, Gift, Lock, Trophy } from 'lucide-react'
import { getRewards } from '../api/rewardApi'
import { errorText } from '../lib/errorText'
import { loadSession } from '../lib/session'
import { rewardImageUrl } from '../lib/supabase'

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
  const need = items.length ? Math.min(...items.map((i) => i.min_points)) : 0
  const giftNeed = giftItems.length ? Math.min(...giftItems.map((i) => i.min_points)) : 0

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
      </div>
    )
  }

  // ---------- รายการรางวัล (ดูอย่างเดียว การแลกทำโดยเจ้าหน้าที่) ----------
  const canAny = items.some((i) => i.can_claim)
  const optionCard = (item) => (
    <div key={item.code} className="flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white p-3">
      {item.can_claim ? (
        <CircleCheck size={22} className="shrink-0 text-pass" aria-hidden="true" />
      ) : (
        <Lock size={20} className="shrink-0 text-slate-400" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{item.name}</span>
        <span className="mt-0.5 block text-xs text-slate-500">
          {item.can_claim ? 'แลกได้' : reasonText(item, data)}
        </span>
      </span>
    </div>
  )

  return (
    <div className="space-y-4 px-4 pt-4">
      <section className={card}>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-gold ring-1 ring-amber-200">
            <Trophy size={26} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">LDNA DOJO REWARDS</h2>
            <p className="text-sm text-slate-500">แลกได้ 1 อย่างเท่านั้น</p>
          </div>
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
            ของที่ระลึก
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

      <p role="status" className="rounded-xl bg-blue-50 px-4 py-3 text-center text-sm font-medium text-blue-800 ring-1 ring-blue-200">
        {canAny
          ? 'นำบัตรพนักงานไปแจ้งเจ้าหน้าที่ที่จุดแลกรางวัล'
          : 'เมื่อถึงเกณฑ์แล้ว นำบัตรพนักงานไปแจ้งเจ้าหน้าที่ที่จุดแลกรางวัล'}
      </p>
    </div>
  )
}
