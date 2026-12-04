import React from 'react';
import { Composition } from 'remotion';
import './fonts';
import { Intro } from './clips/intro/Intro';
import { DURATION, FPS } from './clips/intro/timeline';
import { Tools } from './clips/tools/Tools';
import { DURATION as TOOLS_DURATION } from './clips/tools/timeline';
import { Markets } from './clips/markets/Markets';
import { DURATION as MARKETS_DURATION } from './clips/markets/timeline';
import { Fraud } from './clips/fraud/Fraud';
import { DURATION as FRAUD_DURATION } from './clips/fraud/timeline';
import { Network } from './clips/network/Network';
import { DURATION as NETWORK_DURATION } from './clips/network/timeline';
import { Laundering } from './clips/laundering/Laundering';
import { DURATION as LAUNDERING_DURATION } from './clips/laundering/timeline';
import { Meaning } from './clips/meaning/Meaning';
import { DURATION as MEANING_DURATION } from './clips/meaning/timeline';

/** Compositions are laid out at 1920×1080 and rendered at scale 2 for 3840×2160. */
export const Root: React.FC = () => (
	<>
		<Composition id="Intro" component={Intro} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
		{/* the same clip at 30 fps, for quick drafts (every animation is timed in seconds) */}
		<Composition id="IntroDraft" component={Intro} durationInFrames={Math.ceil((DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Tools" component={Tools} durationInFrames={TOOLS_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="ToolsDraft" component={Tools} durationInFrames={Math.ceil((TOOLS_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Markets" component={Markets} durationInFrames={MARKETS_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="MarketsDraft" component={Markets} durationInFrames={Math.ceil((MARKETS_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Fraud" component={Fraud} durationInFrames={FRAUD_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="FraudDraft" component={Fraud} durationInFrames={Math.ceil((FRAUD_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Network" component={Network} durationInFrames={NETWORK_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="NetworkDraft" component={Network} durationInFrames={Math.ceil((NETWORK_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Laundering" component={Laundering} durationInFrames={LAUNDERING_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="LaunderingDraft" component={Laundering} durationInFrames={Math.ceil((LAUNDERING_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
		<Composition id="Meaning" component={Meaning} durationInFrames={MEANING_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="MeaningDraft" component={Meaning} durationInFrames={Math.ceil((MEANING_DURATION / FPS) * 30)} fps={30} width={1920} height={1080} />
	</>
);
