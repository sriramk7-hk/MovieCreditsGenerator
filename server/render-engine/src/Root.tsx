import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { SequenceComposition } from './compositions/SequenceComposition';

import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import DATA from '../../src/data/mock-credits.json'
import { mergeTemplate } from '@shared/utils/mergeTemplate';

const defaultProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: DEFAULT_TEMPLATE as any,
  totalHeightPx: 0,
  scrollSpeed: 200,
  fps: 30,
  departments: DATA.departments,
  departmentOverrides: [],
  roleOverrides: [],
  entryOverrides: [],
  sequences: [],
  freeElements: [],
  layerOrder: [],
};


const mergedtemplate = mergeTemplate({
  "_id": "6a05a8843bfee1a22008e10d",
  "name": "Classic Cinema",
  "description": "Traditional white-on-black cinema credits",
  "genre": "classic",
  "fonts": {
    "departmentHeader": {
      "fontSize": 56,
      "fontWeight": 700,
      "fontFamily": "Times New Roman",
      "fontStyle": "normal",
      "gradientColors": [],
      "_id": "6a05a8843bfee1a22008e10e"
    },
    "roleTitle": {
      "fontSize": 42,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "italic",
      "gradientColors": [],
      "_id": "6a05a8843bfee1a22008e10f"
    },
    "entryName": {
      "fontSize": 38,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "normal",
      "gradientColors": [],
      "_id": "6a05a8843bfee1a22008e110"
    },
    "characterName": {
      "isValidated": false,
      "fontSize": 34,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "italic",
      "gradientColors": [],
      "_id": "6a05a8843bfee1a22008e111"
    }
  },
  "colors": {
    "background": "#000000",
    "entryName": "#FFFFFF",
    "roleTitle": "#CCCCCC",
    "departmentHeader": "#FFD700"
  },
  "spacing": {
    "lineHeight": 60,
    "departmentGap": 0,
    "roleGap": 60,
    "entryGap": 18,
    "titleEntryGap": 24,
    "topPadding": 0,
    "bottomPadding": 1080
  },
  "layout": {
    "columns": 1,
    "scrollSpeed": 50,
    "fps": 30,
    "characterPosition": "right",
    "resolution": {
      "width": 1920,
      "height": 1080
    },
    "roleTitlePosition": "top",
    "roleTitleColumnWidth": 33
  },
  "imageStyle": {
    "objectFit": "contain",
    "alignment": "center"
  },
  "isBuiltIn": true,
  "__v": 0
} as any, {
        "fonts": {
          "departmentHeader": {
            "isValidated": false,
            "fontSize": 56,
            "fontWeight": 700,
            "fontFamily": "Times New Roman",
            "fontStyle": "normal",
            "gradientColors": [],
            "_id": "6a05a8843bfee1a22008e10e"
          },
          "roleTitle": {
            "isValidated": false,
            "fontSize": 42,
            "fontWeight": 400,
            "fontFamily": "Times New Roman",
            "fontStyle": "italic",
            "gradientColors": [],
            "_id": "6a05a8843bfee1a22008e10f",
            "letterSpacing": 6,
            "textTransform": "none",
            "textShadowOffsetX": -16,
            "textShadowColor": "#0000ff",
            "textShadowOffsetY": 7,
            "textShadowBlur": 6,
            "strokeWidth": 8,
            "strokeColor": "#000000"
          },
          "entryName": {
            "isValidated": false,
            "fontSize": 38,
            "fontWeight": 800,
            "fontFamily": "Times New Roman",
            "fontStyle": "normal",
            "gradientColors": [],
            "_id": "6a05a8843bfee1a22008e110",
            "letterSpacing": 7,
            "textShadowOffsetY": 9,
            "textShadowOffsetX": 1,
            "textShadowColor": "#ff0000",
            "textShadowBlur": 13,
            "textTransform": "lowercase",
            "strokeWidth": 5
          },
          "characterName": {
            "isValidated": false,
            "fontSize": 59,
            "fontWeight": 400,
            "fontFamily": "Times New Roman",
            "fontStyle": "italic",
            "gradientColors": [],
            "_id": "6a05a8843bfee1a22008e111",
            "letterSpacing": -5
          }
        },
        "layout": {
          "layoutType": "scroll",
          "columns": 1,
          "scrollSpeed": 50,
          "secondsPerCard": 3,
          "animationType": "fade",
          "fps": 30,
          "splitPosition": "right",
          "splitRatio": 0.5,
          "characterPosition": "right",
          "resolution": {
            "width": 1920,
            "height": 1080
          },
          "roleTitlePosition": "left"
        },
        "colors": {
          "characterName": "#400080"
        }
      } as any);

const textProps = {
  creditId: "6a05ae3d3bfee1a22008e299",
  templateId: '6a05a8843bfee1a22008e10d',
  departments: [
    {
      "name": "Direction",
      "order": 1,
      "roles": [
        {
          "title": "Director",
          "order": 1,
          "layoutType": "block",
          "entries": [
            {
              "name": "Sathishcc",
              "characterName": "I love directling",
              "type": "text",
              "flagged": false,
              "_id": {
                "$oid": "6a05ae51790c6df06d34ad3f"
              }
            }
          ],
          "_id": "6a05ae51790c6df06d34ad3e"
        }
      ],
      "_id": "6a05ae51790c6df06d34ad3d"
    },
    {
      "name": "Writing",
      "order": 2,
      "roles": [
        {
          "title": "Screenplay",
          "order": 1,
          "layoutType": "block",
          "entries": [
            {
              "name": "Srira",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad42"
            }
          ],
          "_id": "6a05ae51790c6df06d34ad41"
        }
      ],
      "_id": "6a05ae51790c6df06d34ad40"
    },
    {
      "name": "Cast",
      "order": 3,
      "roles": [
        {
          "title": "Actor",
          "order": 1,
          "layoutType": "block",
          "entries": [
            {
              "name": "Vicky",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad45"
            },
            {
              "name": "Venky",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad46"
            },
            {
              "name": "Nandy",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad47"
            },
            {
              "name": "Rena",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad48"
            }
          ],
          "_id": "6a05ae51790c6df06d34ad44"
        }
      ],
      "_id": "6a05ae51790c6df06d34ad43"
    },
    {
      "name": "Music",
      "order": 4,
      "roles": [
        {
          "title": "Composer",
          "order": 1,
          "layoutType": "block",
          "entries": [
            {
              "name": "Soni",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad4b"
            }
          ],
          "_id": "6a05ae51790c6df06d34ad4a"
        }
      ],
      "_id": "6a05ae51790c6df06d34ad49"
    },
    {
      "name": "Special Thanks",
      "order": 5,
      "roles": [
        {
          "title": "Thanks To",
          "order": 1,
          "layoutType": "block",
          "entries": [
            {
              "name": "Q",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad4e"
            },
            {
              "name": "JJ",
              "type": "text",
              "flagged": false,
              "_id": "6a05ae51790c6df06d34ad4f"
            }
          ],
          "_id": "6a05ae51790c6df06d34ad4d"
        }
      ],
      "_id": "6a05ae51790c6df06d34ad4c"
    }
  ],
  template: mergedtemplate,
  totalHeightPx: 0,
  scrollSpeed: 0,
  columns: 1,
  fps: 30,
  departmentOverrides: [],
  entryOverrides: [],
  roleOverrides: [
    {
      "targetId": "6a05ae51790c6df06d34ad3e",
      "overrides": {
        "offsetX": 0,
        "offsetY": 0,
        "zIndex": 1,
        "position": "left",
        "isFixed": false,
        "roleTitlePosition": "top",
        "fontWeight": 400,
        "gradientColors": [],
        "_id": "6a05ce97741cf8bb8387391c"
      }
    }
  ],
  sequences: [
    {
      "id": "6a05b3812551a450c574c916",
      "type": "card",
      "durationInSeconds": 5,
      "sequenceOverrides": {
        "textElements": [
          {
            "id": "zy82o76f",
            "text": "New Text",
            "x": 737,
            "y": 450,
            "color": "#00ff40",
            "fontSize": 80,
            "fontWeight": 400,
            "fontStyle": "italic",
            "textDecoration": "line-through",
            "letterSpacing": -3,
            "textTransform": "lowercase",
            "textAlign": "center",
            "textShadowOffsetX": -1,
            "textShadowOffsetY": -8,
            "textShadowColor": "#00ff80",
            "strokeWidth": 2,
            "gradientColors": [],
            "_id": "6a05b3bb3bfee1a22008e337"
          },
          {
            "id": "ox8cenpo",
            "text": " ",
            "x": 1010,
            "y": 573,
            "fontSize": 80,
            "fontWeight": 400,
            "textAlign": "center",
            "gradientColors": [],
            "_id": "6a05b3bb3bfee1a22008e338"
          }
        ],
        "freeElements": [],
        "animationType": "slide",
        "backgroundColor": "#000000",
        "_id": "6a05b3bb3bfee1a22008e336"
      }
    },
    {
      "id": "48416576-8dc6-4bed-bab4-ed3c4e776d2a",
      "type": "scroll",
      "durationInSeconds": 49.5,
      "label": "Credits Roll",
      "sequenceOverrides": {
        "textElements": [],
        "freeElements": [],
        "_id": "6a05ae3d3bfee1a22008e29e"
      }
    }
  ],
  "freeElements": [
    {
      "id": "6a05b84dbc5c8426c08d5d77",
      "type": "animation",
      "url": "https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/uploads/1778756814009-ffbyvj.gif",
      "x": 802,
      "y": 966,
      "fixed": false,
      "animationType": "none",
      "speed": 45,
      "iteration": "infinite",
      "startTime": 5.5,
      "durationInSeconds": 30
    },
    {
      "id": "6a05b84dbc5c8426c08d5d76",
      "type": "animation",
      "url": "https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/uploads/1778756814009-ffbyvj.gif",
      "x": 702,
      "y": 866,
      "fixed": false,
      "animationType": "rotate",
      "speed": 3,
      "iteration": "infinite",
      "startTime": 8,
      "durationInSeconds": 30
    }
  ],
  "layerOrder": [
    "6a05b84dbc5c8426c08d5d76",
    "sequences",
    "6a05b84dbc5c8426c08d5d77",
  
  ],
}

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SequenceTimeline"
        component={SequenceComposition as any}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={textProps}
        calculateMetadata={({ props }: any) => {
          const fps = (props.fps as number) || 30;
          const seqs: Array<{ durationInSeconds: number }> = props.sequences ?? [];
          const totalSec = seqs.reduce((s, seg) => s + seg.durationInSeconds, 0);
          return {
            durationInFrames: Math.max(1, Math.ceil(totalSec * fps)),
            fps,
          };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
