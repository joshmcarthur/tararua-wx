/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
	readonly HASS_URL?: string;
	readonly HASS_TOKEN?: string;
	readonly USE_FIXTURES?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
