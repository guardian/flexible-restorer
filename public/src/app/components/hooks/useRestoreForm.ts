import { skipToken } from '@reduxjs/toolkit/query/react';
import { useEffect, useMemo, useState } from 'react';
import type { RestoreDestinationView } from '../api/fetchRestoreDestinations';
import {
	useLazyGetRestoreDestinationsQuery,
	useRestoreContentMutation,
} from '../store/flexibleApi';
import { useActiveIndex, useAppDispatch } from '../store/hooks';
import { useGetSnapshotListQuery, useGetUserQuery } from '../store/restorerApi';
import { closeModal, setError } from '../store/viewerSlice';
import { formatLongDateTime } from '../utils/dateFormat';

const CONFIRMATION_ERROR = 'Confirm both statements to restore this version';

/** Source snapshot summary shown in the modal's "From:" column. */
type RestoreSource = {
	revisionId: number | undefined;
	isSecondary: boolean;
	date: string;
};

type UseRestoreForm = {
	isLoading: boolean;
	/** True once the source, permissions and destinations have finished loading. */
	isReady: boolean;
	source: RestoreSource | undefined;
	destinations: RestoreDestinationView[];
	selectedSystemId: string | undefined;
	setSelectedSystemId: (systemId: string) => void;
	selfInContent: boolean;
	setSelfInContent: (value: boolean) => void;
	elseInContent: boolean;
	setElseInContent: (value: boolean) => void;
	/** Set once a submit is attempted without both confirmations checked. */
	confirmationError: string | undefined;
	submit: () => void;
	reset: () => void;
};

/**
 * Restore-form state and behaviour.
 *
 * The active (source) snapshot is resolved from the shared version list plus the
 * `activeIndex` in the Redux viewer slice (owned by the sidebar). When `isOpen`
 * becomes true the user's permissions and the restore destinations are loaded
 * via RTK Query, the cross-stack filter is applied and the current system (or
 * the first destination) is preselected.
 */
const useRestoreForm = (contentId: string, isOpen: boolean): UseRestoreForm => {
	const { data: snapshots } = useGetSnapshotListQuery(contentId);
	const dispatch = useAppDispatch();
	const activeIndex = useActiveIndex();
	const activeSnapshot = snapshots?.[activeIndex] ?? snapshots?.[0];

	const [selectedSystemId, setSelectedSystemId] = useState<
		string | undefined
	>(undefined);
	const [selfInContent, setSelfInContent] = useState(false);
	const [elseInContent, setElseInContent] = useState(false);
	const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
	const isConfirmed = selfInContent && elseInContent;
	const confirmationError =
		hasAttemptedSubmit && !isConfirmed ? CONFIRMATION_ERROR : undefined;

	// Permissions gate the cross-stack destination filter; load them while open.
	const { data: user, isSuccess: isUserLoaded } = useGetUserQuery(
		isOpen ? undefined : skipToken,
	);

	// Fetch destinations with a lazy query, forcing a fresh network fetch on each
	// open (`preferCacheValue: false`) so the modal never shows a stale cached
	// list on reopen. `isDestinationsReady` flips true only once the fetch for the
	// current open has settled, which the modal uses to avoid an open-time flicker.
	const [triggerDestinations] = useLazyGetRestoreDestinationsQuery();
	const [rawDestinations, setRawDestinations] = useState<
		RestoreDestinationView[]
	>([]);
	const [isDestinationsReady, setIsDestinationsReady] = useState(false);
	useEffect(() => {
		if (!isOpen || !activeSnapshot) {
			setRawDestinations([]);
			setIsDestinationsReady(false);
			return;
		}
		let cancelled = false;
		setIsDestinationsReady(false);
		triggerDestinations(contentId, false)
			.unwrap()
			.then((data) => {
				if (!cancelled) {
					setRawDestinations(data);
					setIsDestinationsReady(true);
				}
			})
			.catch(() => {
				// A failed/empty fetch leaves no destinations.
				if (!cancelled) {
					setRawDestinations([]);
					setIsDestinationsReady(true);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [isOpen, activeSnapshot, contentId, triggerDestinations]);

	const [restore, { isLoading }] = useRestoreContentMutation();

	// Only reveal the modal once the source, permissions and destinations are all
	// settled, so its content does not flicker in after it opens.
	const isReady =
		isOpen && !!activeSnapshot && isUserLoaded && isDestinationsReady;

	const canRestoreToAnyStack =
		user?.permissions?.restore_content_to_any_stack === true;
	// Destinations are parsed to destination view models on ingress.
	// Here it filters the destination view models using the user's permissions and the
	// active snapshot's system, which are not available to the query endpoint.
	const destinations = useMemo<RestoreDestinationView[]>(() => {
		if (!activeSnapshot) {
			return [];
		}
		const activeSystemId = activeSnapshot.systemId;
		return rawDestinations.filter(
			(destination) =>
				canRestoreToAnyStack || destination.systemId === activeSystemId,
		);
	}, [rawDestinations, canRestoreToAnyStack, activeSnapshot]);

	// Preselect the current system (or the first destination) once they resolve.
	useEffect(() => {
		if (!isOpen) {
			return;
		}
		const activeSystemId = activeSnapshot?.systemId;
		const selected =
			destinations.find(
				(destination) => destination.systemId === activeSystemId,
			) ?? destinations[0];
		setSelectedSystemId(selected?.systemId);
	}, [destinations, isOpen, activeSnapshot]);

	const source = useMemo<RestoreSource | undefined>(() => {
		if (!activeSnapshot) {
			return undefined;
		}
		return {
			revisionId: activeSnapshot.revisionId,
			isSecondary: activeSnapshot.isSecondary,
			date: formatLongDateTime(activeSnapshot.createdDate),
		};
	}, [activeSnapshot]);

	const reset = (): void => {
		setSelectedSystemId(undefined);
		setSelfInContent(false);
		setElseInContent(false);
		setHasAttemptedSubmit(false);
	};

	const submit = (): void => {
		if (!isConfirmed) {
			setHasAttemptedSubmit(true);
			return;
		}
		const destination = destinations.find(
			(candidate) => candidate.systemId === selectedSystemId,
		);
		if (!activeSnapshot || !destination) {
			return;
		}
		// Opened during the click so popup blockers allow it; navigated once the restore succeeds.
		const composerTab = window.open('', '_blank');
		if (composerTab) {
			composerTab.opener = null;
		}
		restore({
			sourceSystemId: activeSnapshot.systemId,
			contentId,
			sourceTimestamp: activeSnapshot.timestamp,
			destinationSystemId: destination.systemId,
		})
			.unwrap()
			.then(() => {
				const composerUrl = `${destination.composerPrefix}/content/${contentId}`;
				if (composerTab) {
					composerTab.location.href = composerUrl;
				} else {
					window.open(composerUrl, '_blank', 'noopener');
				}
				dispatch(closeModal());
			})
			.catch((error: unknown) => {
				composerTab?.close();
				// Close the modal so the error modal isn't hidden behind it.
				dispatch(closeModal());
				dispatch(setError(error));
			});
	};

	return {
		isLoading,
		isReady,
		source,
		destinations,
		selectedSystemId,
		setSelectedSystemId,
		selfInContent,
		setSelfInContent,
		elseInContent,
		setElseInContent,
		confirmationError,
		submit,
		reset,
	};
};

export { useRestoreForm };
export type { UseRestoreForm, RestoreSource };
export type { RestoreDestinationView } from '../api/fetchRestoreDestinations';
