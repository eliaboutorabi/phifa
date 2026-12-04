/**
 * The project's narrated video on YouTube. Chapter starts are the ones in the YouTube
 * description (whole seconds), which are also the chapter marks in the video file.
 */
import {
	GoalIcon,
	PlaygroundIcon,
	MarketsIcon,
	FraudIcon,
	NetworkIcon,
	LaunderingIcon,
	IdeaIcon
} from '#lib/icons.js';

export const video = {
	id: 'BdMKvffQpOU',
	title: 'What topology adds: Topological Data Analysis of Financial and Accounting Data',
	minutes: 18,
	chapters: [
		{ t: 0, label: 'Introduction', icon: GoalIcon },
		{ t: 47, label: 'The tools', icon: PlaygroundIcon },
		{ t: 192, label: 'Markets', tag: 'Study 1', icon: MarketsIcon },
		{ t: 366, label: 'Fraud and failure', tag: 'Studies 2 and 3', icon: FraudIcon },
		{ t: 571, label: 'Payment networks', tag: 'Study 4', icon: NetworkIcon },
		{ t: 725, label: 'Laundering rings', tag: 'Study 5', icon: LaunderingIcon },
		{ t: 973, label: 'What it means', icon: IdeaIcon }
	]
} as const;

/** m:ss, as YouTube writes chapter times. */
export const clock = (t: number) =>
	`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
