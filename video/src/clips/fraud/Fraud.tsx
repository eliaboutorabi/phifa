/** Clip 4: "Fraud and failure". Studies 2 and 3: do maps of firms find what a linear score misses? */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { ChapterCard } from '../../components/ChapterCard';
import { FailureIcon } from '../../icons';
import { N, T, TAKE, MUSIC } from './timeline';
import { Datasets } from './Datasets';
import { Taiwan } from './Taiwan';
import { Results } from './Results';
import { ZoneScatter, FraudAtlas } from './Gradient';
import { Power } from './Power';
import { Predict } from './Predict';
import { Verdict, Next } from './Closing';

export const Fraud: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 3 · Fraud and failure']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<ChapterCard t={t} icon={FailureIcon} chapter="Chapter 3" title="Fraud and failure" kicker="Studies 2 and 3" question="Where do fraud and failure live?" out={T.fraud - 0.1} />
				<Datasets t={t} />
				<Taiwan t={t} />
				<Results t={t} />
				<ZoneScatter t={t} />
				<FraudAtlas t={t} />
				<Power t={t} />
				<Predict t={t} />
				<Verdict t={t} />
				<Next t={t} />
			</>
		)}
	</ClipShell>
);
