/** Clip 5: "Payment networks". Study 4: does the topology of a transaction's neighbourhood flag illicit Bitcoin payments? */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { ChapterCard } from '../../components/ChapterCard';
import { NetworkIcon } from '../../icons';
import { N, T, TAKE, MUSIC } from './timeline';
import { Relational } from './Relational';
import { Elliptic } from './Elliptic';
import { Ego } from './Ego';
import { Adds } from './Adds';
import { Blocks } from './Blocks';
import { Models } from './Models';
import { Shutdown } from './Shutdown';
import { Cycles } from './Cycles';
import { Verdict, Next } from './Closing';

export const Network: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 4 · Payment networks']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<ChapterCard t={t} icon={NetworkIcon} chapter="Chapter 4" title="Payment networks" kicker="Study 4" question="Does the shape of a payment network mark illicit money?" out={T.cloud - 0.1} />
				<Relational t={t} />
				<Elliptic t={t} />
				<Ego t={t} />
				<Adds t={t} />
				<Blocks t={t} />
				<Models t={t} />
				<Shutdown t={t} />
				<Cycles t={t} />
				<Verdict t={t} />
				<Next t={t} />
			</>
		)}
	</ClipShell>
);
