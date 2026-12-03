/**
 * Clip 1: "Hello, and here is a summary of what to expect." About 41 seconds.
 * Every scene reads the global time t (s) and keys its entrances on the narration's words.
 */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { N, T, TAKE, MUSIC } from './timeline';
import { Title } from './Title';
import { Persistence } from './Persistence';
import { Promise as PromiseScene } from './Promise';
import { Question } from './Question';
import { Studies } from './Studies';
import { Finale } from './Finale';
import { Outro } from './Outro';

export const Intro: React.FC = () => (
	<ClipShell
		N={N}
		take={TAKE}
		music={MUSIC}
		footer={['phifa · What does topology add?', 'Introduction']}
		furnitureOut={[T.end - 1.9, T.end - 1.3]}
	>
		{(t) => (
			<>
				<Title t={t} />
				<Persistence t={t} />
				<PromiseScene t={t} />
				<Question t={t} />
				<Studies t={t} />
				<Finale t={t} />
				<Outro t={t} />
			</>
		)}
	</ClipShell>
);
