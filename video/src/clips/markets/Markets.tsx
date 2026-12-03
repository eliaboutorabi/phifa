/** Clip 3: "Markets". Study 1: is there a topological crash signal? */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { ChapterCard } from '../../components/ChapterCard';
import { MarketsIcon } from '../../icons';
import { N, T, TAKE, MUSIC } from './timeline';
import { Origin } from './Origin';
import { Rebuilt } from './Rebuilt';
import { Expectation } from './Expectation';
import { Twins } from './Twins';
import { Panel } from './Panel';
import { Trends } from './Trends';
import { Drawdowns, OutOfSample } from './Forecasts';
import { Verdict, Next } from './Closing';

export const Markets: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 2 · Markets']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<ChapterCard t={t} icon={MarketsIcon} chapter="Chapter 2" title="Markets" kicker="Study 1" question="Is there a topological crash signal?" out={T.in2018 - 0.1} />
				<Origin t={t} />
				<Rebuilt t={t} />
				<Expectation t={t} />
				<Twins t={t} />
				<Panel t={t} />
				<Trends t={t} />
				<Drawdowns t={t} />
				<OutOfSample t={t} />
				<Verdict t={t} />
				<Next t={t} />
			</>
		)}
	</ClipShell>
);
