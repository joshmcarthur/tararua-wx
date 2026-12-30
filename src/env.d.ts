/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
	readonly HASS_URL?: string;
	readonly HASS_TOKEN?: string;
	readonly MESHMONITOR_URL?: string;
	readonly MESHMONITOR_TOKEN?: string;
	readonly MESHMONITOR_SOURCE?: string;
	readonly MESHMONITOR_CHANNEL?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
