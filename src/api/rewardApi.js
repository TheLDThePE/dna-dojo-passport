// ชั้นเรียก backend ของหน้า Award (supabase/13_rewards.sql)  ดูอย่างเดียว; การแลกอยู่ที่ redeemApi.js  ใช้ EmpNo + PIN ของพนักงานเอง
import { rpc } from './rpc'

// ดูสิทธิ์และรายการรางวัล
// สำเร็จ: { ok, total_points, passed_count, stations_total, all_passed,
//           claim: null | { item_code, item_name, kind, claimed_at },
//           items: [{ code, name, kind, min_points, sold_out, can_claim, reason }] }
//   reason: CLAIMED | NOT_ALL_PASSED | LOW_POINTS | SOLD_OUT (null เมื่อแลกได้)
export const getRewards = (empNo, pin) => rpc('reward_get', { p_emp_no: empNo, p_pin: pin })
