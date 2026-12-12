// การเข้าสู่ระบบของเจ้าหน้าที่จ่ายรางวัล: เก็บใน sessionStorage (อยู่เฉพาะช่วงที่เปิดแท็บ)
const KEY = 'ldna.redeem.creds'

export function loadRedeemCreds() {
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    return c?.staff && c?.password ? c : null
  } catch {
    return null
  }
}

export function saveRedeemCreds(creds) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(creds))
  } catch {
    /* เบราว์เซอร์ปิดการเก็บข้อมูล: ข้ามได้ */
  }
}

export function clearRedeemCreds() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ข้ามได้ */
  }
}
