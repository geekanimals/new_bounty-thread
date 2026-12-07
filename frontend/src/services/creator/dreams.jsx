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
