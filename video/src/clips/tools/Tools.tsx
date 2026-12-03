/** Clip 2: "The tools". Persistent homology, landscapes, Ball Mapper and the null models. */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { N, T, TAKE, MUSIC } from './timeline';
import { Opening } from './Opening';
import { Filtration } from './Filtration';
import { Landscape } from './Landscape';
import { Factor } from './Factor';
import { BallMapperScene } from './BallMapperScene';
import { Fair } from './Fair';
import { Nulls } from './Nulls';
import { Verdict, Next } from './Closing';

export const Tools: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 1 · The tools']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<Opening t={t} />
				<Filtration t={t} />
				<Landscape t={t} />
				<Factor t={t} />
				<BallMapperScene t={t} />
				<Fair t={t} />
				<Nulls t={t} />
				<Verdict t={t} />
				<Next t={t} />
			</>
		)}
	</ClipShell>
);
