// ชั้นเรียก backend ของหน้า Redeem (supabase/16_reward_staff.sql)
// creds = { staff, password } ของเจ้าหน้าที่จ่ายรางวัล ส่งไปตรวจทุกครั้ง
import { rpc } from './rpc'

const auth = (c) => ({ p_staff_emp: c.staff, p_password: c.password })

export const redeemLogin = (c) => rpc('redeem_login', auth(c))
// ส่งอย่างใดอย่างหนึ่ง: { cardNo } จากเครื่องอ่านบัตร หรือ { empNo } ที่พิมพ์เอง
export const redeemFind = (c, { empNo = null, cardNo = null }) =>
  rpc('redeem_find', { ...auth(c), p_target_emp: empNo, p_card_no: cardNo })
export const redeemClaim = (c, empNo, itemCode) =>
  rpc('redeem_claim', { ...auth(c), p_target_emp: empNo, p_item_code: itemCode })
export const redeemStock = (c) => rpc('redeem_stock', auth(c))
export const redeemExport = (c) => rpc('redeem_export', auth(c))
