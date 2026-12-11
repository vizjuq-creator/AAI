import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeText, type TextAnalysis } from '../core/arabicLab';
import { lookupArabicWordNet, type ArabicWordNetLookup } from '../core/arabicWordNet';

const SAMPLE_TEXT = 'كَتَبَ، كِتَاب، مَكْتَبَة، مَكْتُوب';

type LabContextValue = {
  text: string;
  setText: (value: string) => void;
  analysis: TextAnalysis;
  semanticLookups: ArabicWordNetLookup[];
  semanticStatus: 'idle' | 'loading' | 'ready' | 'error';
  enableSemanticLookup: () => void;
  runAnalysis: () => void;
};

const LabContext = createContext<LabContextValue | null>(null);

export function LabProvider({ children }: { children: React.ReactNode }) {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [analysis, setAnalysis] = useState(() => analyzeText(SAMPLE_TEXT));
  const [semanticLookups, setSemanticLookups] = useState<ArabicWordNetLookup[]>([]);
  const [semanticStatus, setSemanticStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [semanticEnabled, setSemanticEnabled] = useState(false);
  const semanticRequestId = useRef(0);

  useEffect(() => {
    if (!semanticEnabled) return;
    const requestId = ++semanticRequestId.current;
    setSemanticStatus('loading');
    setSemanticLookups([]);
    void Promise.all(analysis.words.map((word) => lookupArabicWordNet(word.raw)))
      .then((lookups) => {
        if (requestId !== semanticRequestId.current) return;
        setSemanticLookups(lookups);
        setSemanticStatus('ready');
      })
      .catch(() => {
        if (requestId !== semanticRequestId.current) return;
        setSemanticLookups([]);
        setSemanticStatus('error');
      });
    return () => {
      semanticRequestId.current += 1;
    };
  }, [analysis, semanticEnabled]);

  const value = useMemo(
    () => ({
      text,
      setText,
      analysis,
      semanticLookups,
      semanticStatus,
      enableSemanticLookup: () => setSemanticEnabled(true),
      runAnalysis: () => {
        setAnalysis(analyzeText(text));
        setSemanticEnabled(true);
      },
    }),
    [text, analysis, semanticLookups, semanticStatus],
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabContextValue {
  const context = useContext(LabContext);
  if (!context) throw new Error('useLab must be used inside LabProvider');
  return context;
}
