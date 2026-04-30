import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { CreditsRoll, CreditsRollProps } from './compositions/CreditsRoll';
import { MultiColumn, MultiColumnProps } from './compositions/MultiColumn';
import { TitleCardLayout } from './compositions/TitleCardLayout';
import { KineticLayout } from './compositions/KineticLayout';
import { SplitScreenLayout } from './compositions/SplitScreenLayout';

import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import DATA from '../../src/data/mock-credits.json'

const TEST_TEMPLATE = /** 
* Paste one or more documents here
*/
{
  "name": "Classic Cinema",
  "description": "Traditional white-on-black cinema credits",
  "genre": "classic",
  "fonts": {
    "departmentHeader": {
      "family": "Times New Roman",
      "weight": 700,
      "style": "normal",
      "isValidated": false
    },
    "roleTitle": {
      "family": "Times New Roman",
      "weight": 400,
      "style": "italic",
      "isValidated": false
    },
    "entryName": {
      "family": "Times New Roman",
      "weight": 400,
      "style": "normal",
      "isValidated": false
    }
  },
  "colors": {
    "background": "#000000",
    "entryName": "#FFFFFF",
    "roleTitle": "#CCCCCC",
    "departmentHeader": "#FFD700"
  },
  "spacing": {
    "lineHeight": 27,
    "departmentGap": 13,
    "roleGap": 40,
    "entryGap": 12,
    "topPadding": 0,
    "bottomPadding": 240
  },
  "layout": {
    "layoutType": "scroll",
    "columns": 3,
    "scrollSpeed": 200,
    "secondsPerCard": 3,
    "animationType": "fade",
    "fps": 30,
    "splitPosition": "right",
    "splitRatio": 0.5,
    "resolution": {
      "width": 1920,
      "height": 1080
    }
  },
  "isBuiltIn": true,
  "createdAt": {
    "$date": "2026-04-28T16:18:07.375Z"
  },
  "updatedAt": {
    "$date": "2026-04-28T16:18:07.375Z"
  },
  "__v": 0
}

const TEST_SCROLL = [
  {
    "name": "Direction",
    "order": 1,
    "roles": [
      {
        "title": "Director",
        "order": 1,
        "entries": [
          {
            "name": "Sathish",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a27"
            }
          }
        ],
        "_id": {
          "$oid": "69f0e8a9947cf76fb3782a26"
        }
      }
    ],
    "_id": {
      "$oid": "69f0e8a9947cf76fb3782a25"
    }
  },
  {
    "name": "Writing",
    "order": 2,
    "roles": [
      {
        "title": "Screenplay",
        "order": 1,
        "entries": [
          {
            "name": "Sriram",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a2a"
            }
          }
        ],
        "_id": {
          "$oid": "69f0e8a9947cf76fb3782a29"
        }
      }
    ],
    "_id": {
      "$oid": "69f0e8a9947cf76fb3782a28"
    }
  },
  {
    "name": "Cast",
    "order": 3,
    "roles": [
      {
        "title": "Actors",
        "order": 1,
        "entries": [
          {
            "name": "Vicky",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a2d"
            }
          },
          {
            "name": "Venky",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a2e"
            }
          },
          {
            "name": "Nandy",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a2f"
            }
          },
          {
            "name": "Rena",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a30"
            }
          }
        ],
        "_id": {
          "$oid": "69f0e8a9947cf76fb3782a2c"
        }
      }
    ],
    "_id": {
      "$oid": "69f0e8a9947cf76fb3782a2b"
    }
  },
  {
    "name": "Music",
    "order": 4,
    "roles": [
      {
        "title": "Music",
        "order": 1,
        "entries": [
          {
            "name": "Soni",
            "flagged": false,
            "_id": {
              "$oid": "69f0e8a9947cf76fb3782a33"
            }
          }
        ],
        "_id": {
          "$oid": "69f0e8a9947cf76fb3782a32"
        }
      }
    ],
    "_id": {
      "$oid": "69f0e8a9947cf76fb3782a31"
    }
  }
]

// Default composition props for preview
const defaultSingleProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: TEST_TEMPLATE, // DEFAULT_TEMPLATE as any,
  totalHeightPx: 8640,
  scrollSpeed: 200, // 50,
  fps: 30,
  departments: TEST_SCROLL, // DATA.departments,
};

const defaultMultiProps: any = {
  ...defaultSingleProps,
  columns: 3,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CreditsRoll"
        component={CreditsRoll as any}
        durationInFrames={100} // Placeholder, overridden by calculateMetadata
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="MultiColumn"
        component={MultiColumn as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultMultiProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="TitleCards"
        component={TitleCardLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const secondsPerCard = props.template?.layout?.secondsPerCard || 3;

          // Count total cards (1 per dept + 1 per role)
          let cardCount = 0;
          props.departments?.forEach((d: any) => {
            cardCount += 1; // Dept header
            cardCount += d.roles.length; // Each role card
          });

          const duration = Math.ceil(cardCount * secondsPerCard * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="Kinetic"
        component={KineticLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const secondsPerItem = 2.5;
          let itemCount = 0;
          props.departments?.forEach((d: any) => {
            itemCount += 1 + d.roles.length;
          });
          const duration = Math.ceil(itemCount * secondsPerItem * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="SplitScreen"
        component={SplitScreenLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
