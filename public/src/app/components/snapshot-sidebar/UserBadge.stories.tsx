import preview from '#.storybook/preview';
import { UserBadge } from './UserBadge';

const meta = preview.meta({
	component: UserBadge,
	args: { name: 'Jane Doe', children: 'jane.doe@guardian.co.uk' },
});

export const Default = meta.story();

export const TooltipBelow = meta.story({ args: { placement: 'bottom' } });
