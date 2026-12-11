// Icons are imported with Vite's `?inline` query so they are embedded as
// `data:image/svg+xml` URIs in both dev and build, rather than served as
// separate URLs in dev.
import restorerButtonIcon from '../../lib/icons/svg/restorer-button.svg?inline';

export const icons = {
	restorerButton: restorerButtonIcon,
} as const;
