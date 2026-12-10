/**
 * My Dreams — creator ke apne sapne (Dream Board)
 *   api.my_dreams()            → saari dreams
 *   api.save_dream(p_payload)  → banao / badlo (dream_id ho to update) → dream_id
 *   api.delete_dream(p_dream_id)
 * Dream brands alag hain (api.upsert_dream_brand, profile.jsx).
 */
import { useRpc } from "@/lib/supabase";
import { DOOR, apiCreator } from "./core";

/** meri dreams hook — { data, loading, error, reload } */
export const useMyDreams = () => useRpc(DOOR, "api.my_dreams");
/** naya / badla sapna → { data: dream_id, error } */
export const saveDream = (d) => apiCreator("save_dream", { p_payload: d });
/** sapna hatao → { data: true|false, error } */
export const deleteDream = (id) => apiCreator("delete_dream", { p_dream_id: id });

/* ---------- Dream Life: "pehle socho" (pilot ke peeche) ----------
 *   api.dream_life_access()          → { enabled } — pilot creator ya sabke liye on
 *   api.my_dream_answers()           → { answers, finished_at } — PRIVATE (sirf creator)
 *   api.save_dream_answers(p_answers, p_finished)
 */
/** Dream Life is creator ke liye on hai? → { data: {enabled}, loading } */
export const useDreamAccess = () => useRpc(DOOR, "api.dream_life_access");
/** mere soch wale jawab → { data: {answers, finished_at}, loading, reload } */
export const useDreamAnswers = () => useRpc(DOOR, "api.my_dream_answers");
/** jawab save (beech mein bhi, taaki wapas aaye to wahin se) → { data, error } */
export const saveDreamAnswers = (answers, finished = false) => apiCreator("save_dream_answers", { p_answers: answers, p_finished: !!finished });
