// Fokus-nedtelling på låseskjermen (eget Android-varsel med klokke som teller ned av seg selv).
import { requireOptionalNativeModule } from 'expo-modules-core';

const M = requireOptionalNativeModule('DagplanLive');
export const liveAvailable = !!M;
export function showLive(o) { try { return M ? M.show(o) : false; } catch (e) { return false; } }
export function hideLive() { try { return M ? M.hide() : false; } catch (e) { return false; } }
