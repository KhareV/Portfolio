"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

const LoadingContext = createContext({
  heroReady: false,
  setHeroReady: () => {},
  modelsReady: false,
  setModelsReady: () => {},
  isAppReady: false,
  // Without a provider there is no intro to wait for.
  introRevealed: true,
  setIntroRevealed: () => {},
  introComplete: true,
  setIntroComplete: () => {},
});

export const LoadingProvider = ({ children }) => {
  const [heroReady, setHeroReady] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  // The home page has started to show: the intro's portal is opening onto it,
  // or there is no intro this visit. The hero holds its typing intro until then.
  const [introRevealed, setIntroRevealed] = useState(false);
  // The intro has handed over to the page (or there was none): the page's own
  // prompts (e.g. the background-music question) may appear now.
  const [introComplete, setIntroComplete] = useState(false);

  // App is ready when BOTH Hero component AND 3D models are ready
  const isAppReady = heroReady && modelsReady;

  const value = {
    heroReady,
    setHeroReady: useCallback((ready) => {
      setHeroReady(ready);
    }, []),
    modelsReady,
    setModelsReady: useCallback((ready) => {
      setModelsReady(ready);
    }, []),
    isAppReady,
    introRevealed,
    setIntroRevealed: useCallback((revealed) => {
      setIntroRevealed(revealed);
    }, []),
    introComplete,
    setIntroComplete: useCallback((complete) => {
      setIntroComplete(complete);
    }, []),
  };

  return (
    <LoadingContext.Provider value={value}>{children}</LoadingContext.Provider>
  );
};

export const useLoadingContext = () => {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error("useLoadingContext must be used within LoadingProvider");
  }
  return context;
};
