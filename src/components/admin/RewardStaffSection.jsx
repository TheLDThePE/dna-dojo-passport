import { useEffect, useState } from 'react'
import { adminListRewardStaff, adminRemoveRewardStaff, adminSetRewardStaff } from '../../api/adminApi'
import { errorText } from '../../lib/errorText'
import { btnGhost, btnPrimary, card, Field, inputCls, Notice } from './ui'

const MIN_PASSWORD = 6

// ตั้ง/เปลี่ยนรหัส/ลบ บัญชีเจ้าหน้าที่ที่ใช้เข้าหน้า Redeem
export default function RewardStaffSection({ pw, fail }) {
  const [rows, setRows] = useState(null)
  const [empNo, setEmpNo] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    adminListRewardStaff(pw).then((r) => {
      if (ignore || fail(r)) return
      if (!r.ok) return setNotice({ type: 'error', text: errorText(r, 'admin') })
      setRows(r.rows)
    })
    return () => {
      ignore = true
    }
  }, [pw, fail, reloadKey])

  async function save(e) {
    e.preventDefault()
    const id = empNo.trim().toUpperCase()
    if (!id) return
    if (password.length < MIN_PASSWORD) {
      return setNotice({ type: 'error', text: `รหัสผ่านต้องยาวอย่างน้อย ${MIN_PASSWORD} ตัว` })
    }
    setBusy(true)
    setNotice(null)
    const r = await adminSetRewardStaff(pw, id, password)
    setBusy(false)
    if (fail(r)) return
    if (!r.ok) return setNotice({ type: 'error', text: errorText(r, 'admin') })
    setNotice({ type: 'ok', text: `บันทึกเจ้าหน้าที่ ${id} แล้ว` })
    setEmpNo('')
    setPassword('')
    setReloadKey((k) => k + 1)
  }

  async function remove(row) {
    if (!window.confirm(`ลบสิทธิ์เจ้าหน้าที่ของ ${row.emp_no} ${row.name}?`)) return
    setBusy(true)
    setNotice(null)
    const r = await adminRemoveRewardStaff(pw, row.emp_no)
    setBusy(false)
    if (fail(r)) return
    if (!r.ok) return setNotice({ type: 'error', text: errorText(r, 'admin') })
    setNotice({ type: 'ok', text: `ลบสิทธิ์ ${row.emp_no} แล้ว` })
    setReloadKey((k) => k + 1)
  }

  return (
    <section className={card}>
      <h3 className="text-sm font-bold">เจ้าหน้าที่จ่ายรางวัล</h3>
      <form onSubmit={save} className="mt-3 space-y-3">
        <Field id="rs-emp" label="รหัสพนักงาน">
          <input id="rs-emp" value={empNo} onChange={(e) => setEmpNo(e.target.value.toUpperCase())} maxLength={10} autoComplete="off" className={inputCls} />
        </Field>
        <Field id="rs-pw" label={`รหัสผ่าน (อย่างน้อย ${MIN_PASSWORD} ตัว)`}>
          <input id="rs-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={inputCls} />
        </Field>
        <button type="submit" disabled={busy || !empNo.trim() || !password} className={`${btnPrimary} w-full`}>
          เพิ่ม / เปลี่ยนรหัสผ่าน
        </button>
      </form>
      <div className="mt-3">
        <Notice notice={notice} />
      </div>
      {rows?.length === 0 && <p className="mt-3 text-sm text-slate-500">ยังไม่มีเจ้าหน้าที่</p>}
      <ul className="mt-2 divide-y divide-slate-100">
        {rows?.map((row) => (
          <li key={row.emp_no} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate">
              <b>{row.emp_no}</b> {row.name}
            </span>
            <button type="button" disabled={busy} onClick={() => remove(row)} className={btnGhost}>
              ลบ
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
