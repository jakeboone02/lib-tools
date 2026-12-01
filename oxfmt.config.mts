import type { OxfmtConfig } from 'oxfmt';
import base from './configs/oxfmt.mjs';

const config: OxfmtConfig = { ...base, ignorePatterns: [] };

export default config;
