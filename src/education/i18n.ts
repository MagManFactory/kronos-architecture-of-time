export type LanguageCode = 'en' | 'fr' | 'de';

export interface LocaleStrings {
  subtitle: string;
  modes: {
    live: string;
    explore: string;
    explode: string;
    timemachine: string;
    xray: string;
    astronomy: string;
    watchmaker: string;
    gallery: string;
  };
  demosTitle: string;
  demos: {
    oneSecond: string;
    humanLifetime: string;
    accumulatedError: string;
    clockStops: string;
    reverseUniverse: string;
  };
  skipIntro: string;
  suppressIntro: string;
  touchToExplore: string;
  scaleDisclosure: string;
  reverseDisclaimer: string;
  explodedKinematicNote: string;
  discover: string;
  understand: string;
  investigate: string;
}

export const LOCALES: Record<LanguageCode, LocaleStrings> = {
  en: {
    subtitle: 'The Architecture of Time',
    modes: {
      live: 'Live',
      explore: 'Explore',
      explode: 'Explode',
      timemachine: 'Time',
      xray: 'X-Ray',
      astronomy: 'Astronomy',
      watchmaker: 'Watchmaker',
      gallery: 'Gallery'
    },
    demosTitle: 'Experiences',
    demos: {
      oneSecond: 'A · One Second',
      humanLifetime: 'B · One Human Lifetime',
      accumulatedError: 'C · The Accumulated Error',
      clockStops: 'D · The Clock Stops',
      reverseUniverse: 'E · Reverse the Universe'
    },
    skipIntro: 'Skip Introduction',
    suppressIntro: 'Do not show on future visits',
    touchToExplore: 'Touch anywhere to explore the instrument',
    scaleDisclosure:
      'Scale disclosure: Planetary diameters and orbital radii are compressed logarithmically for visual legibility. True Neptune orbit is 30.07 AU; Sun diameter is 109× Earth.',
    reverseDisclaimer:
      'Simulation note: Reverse motion is an explanatory visualization. In a physical movement, the barrel click pawl and calendar jumpers prevent literal reverse drive.',
    explodedKinematicNote:
      'Explanatory visualization: Separated gears retain their connected-state angular velocities.',
    discover: 'Discover',
    understand: 'Understand',
    investigate: 'Investigate'
  },
  fr: {
    subtitle: "L'Architecture du Temps",
    modes: {
      live: 'Direct',
      explore: 'Explorer',
      explode: 'Éclaté',
      timemachine: 'Temps',
      xray: 'Rayons X',
      astronomie: 'Astronomie',
      astronomy: 'Astronomie',
      watchmaker: 'Horloger',
      gallery: 'Galerie'
    } as LocaleStrings['modes'],
    demosTitle: 'Expériences',
    demos: {
      oneSecond: 'A · Une Seconde',
      humanLifetime: 'B · Une Vie Humaine',
      accumulatedError: "C · L'Erreur Accumulée",
      clockStops: "D · L'Horloge s'Arrête",
      reverseUniverse: "E · Inverser l'Univers"
    },
    skipIntro: "Passer l'introduction",
    suppressIntro: 'Ne plus afficher automatiquement',
    touchToExplore: "Touchez l'écran pour explorer l'instrument",
    scaleDisclosure:
      "Note d'échelle : Les diamètres planétaires et rayons orbitaux sont compressés pour la lisibilité muséale.",
    reverseDisclaimer:
      'Visualisation explicative : Les cliquets de barillet empêchent physiquement une marche arrière réelle.',
    explodedKinematicNote:
      'Visualisation cinématique : Les engrenages séparés conservent leurs vitesses accouplées.',
    discover: 'Découvrir',
    understand: 'Comprendre',
    investigate: 'Examiner'
  },
  de: {
    subtitle: 'Die Architektur der Zeit',
    modes: {
      live: 'Live',
      explore: 'Erkunden',
      explode: 'Explosion',
      timemachine: 'Zeit',
      xray: 'Röntgen',
      astronomy: 'Astronomie',
      watchmaker: 'Uhrmacher',
      gallery: 'Galerie'
    },
    demosTitle: 'Erlebnisse',
    demos: {
      oneSecond: 'A · Eine Sekunde',
      humanLifetime: 'B · Ein Menschenleben',
      accumulatedError: 'C · Der Akkumulierte Fehler',
      clockStops: 'D · Die Uhr Bleibt Stehen',
      reverseUniverse: 'E · Das Universum Umkehren'
    },
    skipIntro: 'Einführung überspringen',
    suppressIntro: 'Bei künftigen Besuchen nicht anzeigen',
    touchToExplore: 'Berühren zum Erkunden des Instruments',
    scaleDisclosure:
      'Maßstabshinweis: Planetengrößen und Bahnradia sind für die museale Lesbarkeit logarithmisch komprimiert.',
    reverseDisclaimer:
      'Simulationshinweis: Rückwärtslauf ist eine erklärende Darstellung; reale Sperrklinken verhindern mechanischen Rücklauf.',
    explodedKinematicNote:
      'Erklärende Kinematik: Getrennte Zahnräder behalten ihre gekoppelten Winkelgeschwindigkeiten.',
    discover: 'Entdecken',
    understand: 'Verstehen',
    investigate: 'Analysieren'
  }
};
