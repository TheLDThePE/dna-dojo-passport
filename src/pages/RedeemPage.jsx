import { useEffect, useRef, useState } from 'react'
import { CircleCheck, Download, LoaderCircle, Lock, LogOut, Package, ScanLine } from 'lucide-react'
import { redeemClaim, redeemExport, redeemFind, redeemLogin, redeemStock } from '../api/redeemApi'
import { errorText } from '../lib/errorText'
import { normalizeCard, useCardReader } from '../lib/cardReader'
import { bangkokText, exportXlsx, stampName } from '../lib/exportFile'
import { clearRedeemCreds, loadRedeemCreds, saveRedeemCreds } from '../lib/redeemSession'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import RewardStockDialog from '../components/RewardStockDialog'
import { btnGhost, btnPrimary, card, Field, inputCls, Notice } from '../components/admin/ui'

const fullName = (e) => `${e.name_th ?? ''} ${e.surname_th ?? ''}`.trim()

function reasonText(item, person) {
  switch (item.reason) {
    case 'NOT_ALL_PASSED':
      return `ต้องผ่านครบ ${person.stations_total} สถานีก่อน`
    case 'LOW_POINTS':
      return `ต้องมี ${item.min_points} คะแนน (ขาดอีก ${Math.max(0, item.min_points - person.total_points)})`
    case 'SOLD_OUT':
      return 'หมดแล้ว'
    default:
      return ''
  }
}

// หน้า Redeem: เจ้าหน้าที่ล็อกอิน -> สแกนบัตร/พิมพ์รหัสพนักงาน -> เลือกรางวัล -> ยืนยัน
export default function RedeemPage() {
  const [view, setView] = useState(() => (loadRedeemCreds() ? 'boot' : 'login'))
  const [session, setSession] = useState(null) // { creds, staffName }
  const [form, setForm] = useState({ staff: '', password: '' })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const [person, setPerson] = useState(null) // ผลของ redeem_find
  const [loading, setLoading] = useState(false)
  const [picked, setPicked] = useState('')
  const [notice, setNotice] = useState(null)
  const [manual, setManual] = useState('')
  const [typing, setTyping] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [showStock, setShowStock] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const seq = useRef(0) // ทิ้งผลของคำขอเก่าเมื่อสแกนคนใหม่หรือออกจากระบบ

  // กู้การเข้าสู่ระบบเดิมหลังรีเฟรช/สลับหน้า
  useEffect(() => {
    const creds = loadRedeemCreds()
    if (!creds) return undefined
    let ignore = false
    redeemLogin(creds).then((r) => {
      if (ignore) return
      if (r.ok) {
        setSession({ creds, staffName: r.staff })
        setView('work')
        return
      }
      if (r.error !== 'NETWORK') clearRedeemCreds()
      setMessage(errorText(r, 'redeem'))
      setView('login')
    })
    return () => {
      ignore = true
    }
  }, [])

  function clearPerson() {
    seq.current += 1
    setPerson(null)
    setLoading(false)
    setPicked('')
    setConfirmOpen(false)
    setSending(false)
    setSendError('')
  }

  function logout(msg = '') {
    clearRedeemCreds()
    clearPerson()
    setSession(null)
    setNotice(null)
    setManual('')
    setTyping(false)
    setShowStock(false)
    setForm((f) => ({ ...f, password: '' }))
    setMessage(msg)
    setView('login')
  }

  function sessionLost(r) {
    if (r.error !== 'INVALID_CREDENTIALS' && r.error !== 'LOCKED') return false
    logout(errorText(r, 'redeem'))
    return true
  }

  async function submitLogin(e) {
    e.preventDefault()
    const creds = { staff: form.staff.trim().toUpperCase(), password: form.password }
    if (!creds.staff || !creds.password) return
    setBusy(true)
    setMessage('')
    const r = await redeemLogin(creds)
    setBusy(false)
    if (!r.ok) return setMessage(errorText(r, 'redeem'))
    saveRedeemCreds(creds)
    setSession({ creds, staffName: r.staff })
    setForm({ staff: creds.staff, password: '' })
    setView('work')
  }

  async function lookup(target) {
    clearPerson()
    setNotice(null)
    const mine = seq.current
    setLoading(true)
    const r = await redeemFind(session.creds, target)
    if (mine !== seq.current) return
    setLoading(false)
    if (r.ok) return setPerson(r)
    if (sessionLost(r)) return
    setNotice({
      type: 'error',
      text:
        r.error === 'NOT_FOUND' && target.cardNo
          ? 'ไม่พบบัตรใบนี้ในระบบ ลองพิมพ์รหัสพนักงานแทน'
          : errorText(r, 'redeem'),
    })
  }

  function handleScan(raw) {
    const cardNo = normalizeCard(raw)
    if (cardNo) lookup({ cardNo })
  }

  function submitManual(e) {
    e.preventDefault()
    const empNo = manual.trim().toUpperCase()
    if (!empNo) return
    setManual('')
    setTyping(false)
    lookup({ empNo })
  }

  const scanLive = view === 'work' && !confirmOpen && !typing && !showStock
  useCardReader({ enabled: scanLive, onScan: handleScan })

  async function confirmClaim() {
    const mine = seq.current
    const empNo = person.employee.emp_no
    setSending(true)
    setSendError('')
    const r = await redeemClaim(session.creds, empNo, picked)
    if (mine !== seq.current) return
    if (r.ok) {
      setSending(false)
      setConfirmOpen(false)
      setPicked('')
      setPerson(r)
      setNotice({ type: 'ok', text: 'บันทึกการแลกแล้ว มอบของให้พนักงานได้เลย' })
      return
    }
    if (sessionLost(r)) return
    if (['ALREADY_CLAIMED', 'OUT_OF_STOCK', 'NOT_ELIGIBLE', 'BAD_ITEM'].includes(r.error)) {
      // ข้อมูลบนจอเก่าแล้ว โหลดใหม่
      await lookup({ empNo })
      setNotice({ type: 'error', text: errorText(r, 'redeem') })
      return
    }
    setSending(false)
    setSendError(errorText(r, 'redeem'))
  }

  async function download() {
    setDownloading(true)
    setNotice(null)
    const r = await redeemExport(session.creds)
    if (!r.ok) {
      setDownloading(false)
      if (!sessionLost(r)) setNotice({ type: 'error', text: errorText(r, 'redeem') })
      return
    }
    if (!r.rows.length) {
      setDownloading(false)
      setNotice({ type: 'error', text: 'ยังไม่มีรายการแลกรางวัล' })
      return
    }
    try {
      await exportXlsx(
        {
          header: ['รหัส', 'ชื่อ', 'แผนก', 'รางวัล', 'แลกเมื่อ', 'คะแนนตอนแลก'],
          rows: r.rows.map((x) => [
            x.emp_no, fullName(x), x.dept_code ?? '', x.item_name,
            bangkokText(x.claimed_at), x.points_at_claim,
          ]),
        },
        stampName('reward-claims'),
      )
    } catch {
      setNotice({ type: 'error', text: 'สร้างไฟล์ Excel ไม่สำเร็จ ลองอีกครั้ง' })
    }
    setDownloading(false)
  }

  if (view === 'boot') {
    return <p className="p-8 text-center text-sm text-slate-500">กำลังโหลด…</p>
  }

  if (view === 'login') {
    return (
      <form onSubmit={submitLogin} className="p-5">
        <div className={`${card} space-y-4`}>
          <div>
            <h2 className="text-lg font-bold">เจ้าหน้าที่แลกรางวัล</h2>
            <p className="mt-1 text-sm text-slate-500">ใส่รหัสพนักงานและรหัสผ่านที่ผู้ดูแลตั้งให้</p>
          </div>
          <Field id="redeem-staff" label="รหัสพนักงานของเจ้าหน้าที่">
            <input
              id="redeem-staff"
              value={form.staff}
              onChange={(e) => setForm({ ...form, staff: e.target.value.toUpperCase() })}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={10}
              className={inputCls}
            />
          </Field>
          <Field id="redeem-password" label="รหัสผ่าน">
            <input
              id="redeem-password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="off"
              className={inputCls}
            />
          </Field>
          <p role="alert" className="min-h-5 text-sm text-red-600">{message}</p>
          <button type="submit" disabled={busy || !form.staff.trim() || !form.password} className={`${btnPrimary} w-full`}>
            {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
          </button>
        </div>
      </form>
    )
  }

  const pickedItem = person?.items.find((i) => i.code === picked)

  return (
    <div className="space-y-4 px-4 pb-4 pt-4">
      <section className={card}>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm text-slate-500">
            เจ้าหน้าที่: <b className="text-ink">{session.staffName}</b>
          </p>
          <button type="button" onClick={() => logout()} className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-slate-500">
            <LogOut size={16} aria-hidden="true" />
            ออก
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setShowStock(true)} className={`${btnGhost} flex items-center justify-center gap-1.5`}>
            <Package size={16} aria-hidden="true" />
            ดูสต็อก
          </button>
          <button type="button" onClick={download} disabled={downloading} className={`${btnGhost} flex items-center justify-center gap-1.5`}>
            <Download size={16} aria-hidden="true" />
            {downloading ? 'กำลังสร้างไฟล์…' : 'ดาวน์โหลด Excel'}
          </button>
        </div>
      </section>

      <section className={card}>
        <p role="status" className="flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${scanLive ? 'animate-pulse bg-pass' : 'bg-amber-400'}`} />
          {scanLive ? 'พร้อมสแกนบัตร' : 'พักการสแกน'}
        </p>
        <form onSubmit={submitManual} className="mt-3 flex gap-2">
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value.toUpperCase())}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            aria-label="รหัสพนักงาน"
            placeholder="หรือพิมพ์รหัสพนักงาน"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={10}
            className={`${inputCls} min-w-0 flex-1`}
          />
          <button type="submit" disabled={!manual.trim()} className={btnPrimary}>ค้นหา</button>
        </form>
      </section>

      <Notice notice={notice} />

      {loading && (
        <p className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
          <LoaderCircle size={20} className="animate-spin" aria-hidden="true" />
          กำลังค้นหา…
        </p>
      )}

      {!loading && !person && (
        <section className={`${card} flex flex-col items-center py-10 text-center`}>
          <ScanLine size={40} className="text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-base font-bold">แตะบัตรพนักงานที่เครื่องอ่าน</p>
        </section>
      )}

      {person && (
        <>
          <section className={`${card} flex items-center gap-4`}>
            <Avatar empNo={person.employee.emp_no} size={88} />
            <div className="min-w-0">
              <p className="text-lg font-bold leading-snug">{fullName(person.employee)}</p>
              <p className="text-sm text-slate-500">
                {person.employee.emp_no} · {person.employee.dept_code}
              </p>
              <p className="mt-1 text-sm">
                คะแนน <b className="text-xl">{person.total_points}</b> · ผ่าน {person.passed_count}/{person.stations_total}
              </p>
            </div>
          </section>

          {person.claim ? (
            <section className="rounded-2xl bg-green-50 p-5 text-center ring-1 ring-green-200">
              <CircleCheck size={36} className="mx-auto text-pass" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-green-900">แลกรางวัลแล้ว</p>
              <p className="mt-1 text-xl font-extrabold">{person.claim.item_name}</p>
              <p className="mt-1 text-sm text-slate-600">เมื่อ {bangkokText(person.claim.claimed_at)}</p>
            </section>
          ) : (
            <section className={card}>
              <h3 className="mb-3 text-base font-bold">พนักงานต้องการแลกอะไร</h3>
              <div className="space-y-2.5">
                {person.items.map((item) => (
                  <label
                    key={item.code}
                    className={`flex items-center gap-3 rounded-xl border-2 p-3 has-focus-visible:outline-2 has-focus-visible:outline-blue-600 ${
                      item.can_claim ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                    } ${picked === item.code ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}
                  >
                    <input
                      type="radio"
                      name="redeem-item"
                      checked={picked === item.code}
                      disabled={!item.can_claim}
                      onChange={() => setPicked(item.code)}
                      className={item.can_claim ? 'h-5 w-5' : 'sr-only'}
                    />
                    {!item.can_claim && <Lock size={18} className="text-slate-400" aria-hidden="true" />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{item.name}</span>
                      <span className="block text-xs text-slate-500">
                        {item.can_claim ? `เหลือ ${item.remaining}` : reasonText(item, person)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={!pickedItem?.can_claim}
                onClick={() => {
                  setSendError('')
                  setConfirmOpen(true)
                }}
                className="mt-4 w-full rounded-xl bg-pass py-3 text-base font-bold text-white disabled:opacity-40"
              >
                {pickedItem ? `แลก: ${pickedItem.name}` : 'เลือกรางวัล'}
              </button>
            </section>
          )}

          <button
            type="button"
            onClick={() => {
              clearPerson()
              setNotice(null)
            }}
            className={`${btnPrimary} w-full`}
          >
            คนถัดไป
          </button>
        </>
      )}

      {confirmOpen && person && pickedItem && (
        <Modal title="ยืนยันการแลกรางวัล" onClose={() => setConfirmOpen(false)} busy={sending}>
          <div className="mt-3 flex items-center gap-3">
            <Avatar empNo={person.employee.emp_no} size={72} />
            <div className="min-w-0">
              <p className="font-bold">{fullName(person.employee)}</p>
              <p className="text-sm text-slate-500">{person.employee.emp_no}</p>
            </div>
          </div>
          <p className="mt-3 text-lg font-bold">{pickedItem.name}</p>
          <p className="mt-1 text-sm text-slate-600">
            แลกได้ 1 อย่าง เปลี่ยนไม่ได้ และพนักงานจะกด Restart ไม่ได้อีก
          </p>
          <p role="alert" className="mt-3 min-h-5 text-sm text-red-600">{sendError}</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setConfirmOpen(false)} disabled={sending} className="rounded-xl bg-slate-100 py-3 text-base font-bold text-slate-700 disabled:opacity-50">
              ยกเลิก
            </button>
            <button type="button" onClick={confirmClaim} disabled={sending} className="rounded-xl bg-pass py-3 text-base font-bold text-white disabled:opacity-60">
              {sending ? 'กำลังบันทึก…' : 'ยืนยัน'}
            </button>
          </div>
        </Modal>
      )}

      {showStock && (
        <RewardStockDialog load={() => redeemStock(session.creds)} onClose={() => setShowStock(false)} />
      )}
    </div>
  )
}
