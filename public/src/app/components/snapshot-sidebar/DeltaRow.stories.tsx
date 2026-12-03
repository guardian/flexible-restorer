import preview from '#.storybook/preview';
import { DeltaRow } from './DeltaRow';
import { SnapshotTable } from './SnapshotTable';

const meta = preview.meta({
	component: DeltaRow,
	args: { id: 'delta', label: '1 day' },
	decorators: [
		(Story) => (
			<SnapshotTable>
				<Story />
			</SnapshotTable>
		),
	],
});

export const Default = meta.story();
