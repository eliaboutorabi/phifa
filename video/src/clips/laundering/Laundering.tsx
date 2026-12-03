/** Clip 6: "Laundering rings". Study 5: does topology catch money that goes round? */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { ChapterCard } from '../../components/ChapterCard';
import { LaunderingIcon } from '../../icons';
import { N, T, TAKE, MUSIC } from './timeline';
import { Opening } from './Opening';
import { Benchmarks } from './Benchmarks';
import { Features } from './Features';
import { Control } from './Control';
import { Degrees } from './Degrees';
import { Average } from './Average';
import { Split } from './Split';
import { RoundTrips } from './RoundTrips';
import { Rewired, Attack, NoCap, Keeps } from './Checks';
import { Verdict, Next } from './Closing';

export const Laundering: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 5 · Laundering rings']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<ChapterCard t={t} icon={LaunderingIcon} chapter="Chapter 5" title="Laundering rings" kicker="Study 5" question="Does topology catch money that goes round?" out={T.ring - 0.1} />
				<Opening t={t} />
				<Benchmarks t={t} />
				<Features t={t} />
				<Control t={t} />
				<Degrees t={t} />
				<Average t={t} />
				<Split t={t} />
				<RoundTrips t={t} />
				<Rewired t={t} />
				<Attack t={t} />
				<NoCap t={t} />
				<Keeps t={t} />
				<Verdict t={t} />
				<Next t={t} />
			</>
		)}
	</ClipShell>
);
