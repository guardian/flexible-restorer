/** @jsxImportSource @emotion/react */
import { baseColors } from '@guardian/stand';
import { Avatar } from '@guardian/stand/Avatar';
import type { AvatarProps } from '@guardian/stand/Avatar';
import { TopBar, TopBarToolName } from '@guardian/stand/TopBar';
import type { TopBarTheme, TopBarToolNameProps } from '@guardian/stand/TopBar';
import type { FunctionComponent } from 'react';
import logoUrl from '../../../images/restorer-white-38.svg';
import type { User } from './api/fetchUser';
import { useGetUserQuery } from './store/restorerApi';

const topBarTheme: TopBarTheme = {
	backgroundColor: baseColors.teal[200],
	toolName: { color: '#ffffff' },
};

type FaviconWithImage = Extract<
	TopBarToolNameProps['favicon'],
	{ src: string }
>;

const favicon: FaviconWithImage = {
	src: logoUrl,
	alt: 'Flexible Restorer',
	letter: 'R',
};

// TopBar only places an Avatar on the right when it is a direct child, so this
// returns props rather than a wrapping component.
const avatarProps = (user: User): AvatarProps => {
	const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
	const initials =
		[user.firstName, user.lastName]
			.map((part) => part?.charAt(0) ?? '')
			.join('')
			.toUpperCase() || '?';

	return user.avatarUrl
		? { src: user.avatarUrl, alt: name || 'User avatar', initials }
		: { initials, ...(name && { alt: name }) };
};

const AppHeader: FunctionComponent = () => {
	const { data: user } = useGetUserQuery();

	return (
		<TopBar
			theme={topBarTheme}
			collapseBelow={{ toolName: 'sm', containerLeft: 'lg' }}
		>
			<TopBarToolName name="Restorer" favicon={favicon} />
			{user && <Avatar {...avatarProps(user)} />}
		</TopBar>
	);
};

export { AppHeader };
