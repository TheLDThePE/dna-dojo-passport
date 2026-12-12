// ชั้นเรียก backend ของหน้า Award (supabase/13_rewards.sql)  ใช้ EmpNo + PIN ของพนักงานเอง
import { rpc } from './rpc'

// ดูสิทธิ์และรายการรางวัล
// สำเร็จ: { ok, total_points, passed_count, stations_total, all_passed,
//           claim: null | { item_code, item_name, kind, claimed_at },
//           items: [{ code, name, kind, min_points, sold_out, can_claim, reason }] }
//   reason: CLAIMED | NOT_ALL_PASSED | LOW_POINTS | SOLD_OUT (null เมื่อแลกได้)
export const getRewards = (empNo, pin) => rpc('reward_get', { p_emp_no: empNo, p_pin: pin })

// แลกรางวัล: พนักงานเลือกรายการ + เจ้าหน้าที่กรอกรหัสเจ้าหน้าที่ 6 หลัก
// สำเร็จ: { ok, claim }   ไม่สำเร็จ: ALREADY_CLAIMED / NOT_ELIGIBLE / OUT_OF_STOCK / INVALID_STAFF_CODE / LOCKED / ...
export const claimReward = (empNo, pin, itemCode, staffCode) =>
  rpc('reward_claim', { p_emp_no: empNo, p_pin: pin, p_item_code: itemCode, p_staff_code: staffCode })

// ดูสต็อกของรางวัล (เจ้าหน้าที่/Admin): ต้องล็อกอิน Passport บนเครื่องนั้น + กรอกรหัสเจ้าหน้าที่
// สำเร็จ: { ok, items: [{ code, name, kind, min_points, stock_total, claimed, remaining }] }
// ไม่สำเร็จ: INVALID_STAFF_CODE (+attempts_left) / LOCKED / STAFF_CODE_NOT_SET / INVALID_CREDENTIALS ...
export const getRewardStock = (empNo, pin, staffCode) =>
  rpc('reward_stock_view', { p_emp_no: empNo, p_pin: pin, p_staff_code: staffCode })
