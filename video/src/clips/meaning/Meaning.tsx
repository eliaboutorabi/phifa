/** Clip 7: "What it means". The paper's discussion and conclusion: what topology adds, the burden of proof, and the next test. */
import React from 'react';
import { ClipShell } from '../../components/ClipShell';
import { ChapterCard } from '../../components/ChapterCard';
import { IdeaIcon } from '../../icons';
import { N, T, TAKE, MUSIC } from './timeline';
import { Recap } from './Recap';
import { Burden, Standards, NextTest, Thanks } from './Closing';

export const Meaning: React.FC = () => (
	<ClipShell N={N} take={TAKE} music={MUSIC} footer={['phifa · What does topology add?', 'Chapter 6 · What it means']} furnitureOut={[T.end - 1.9, T.end - 1.3]}>
		{(t) => (
			<>
				<ChapterCard t={t} icon={IdeaIcon} chapter="Chapter 6" title="What it means" kicker="Discussion" question="Five studies, one question: what does topology add?" out={T.markets - 0.1} />
				<Recap t={t} />
				<Burden t={t} />
				<Standards t={t} />
				<NextTest t={t} />
				<Thanks t={t} />
			</>
		)}
	</ClipShell>
);
