// Icons are imported with Vite's `?inline` query so they are embedded as
// `data:image/svg+xml` URIs in both dev and build, rather than served as
// separate URLs in dev.
import wrenchDisabledIcon from '../../lib/icons/svg/wrench-disabled.svg?inline';

export const icons = {
	wrenchDisabled: wrenchDisabledIcon,
} as const;
