import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { SequenceComposition } from './compositions/SequenceComposition';
import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';

const SAMPLE_DATA = [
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
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc80fa"
          }
        ],
        "_id": "6a09cf8ef5281ecfd4bc80f9"
      }
    ],
    "_id": "6a09cf8ef5281ecfd4bc80f8"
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
            "_id": "6a09cf8ef5281ecfd4bc80fd"
          }
        ],
        "_id": "6a09cf8ef5281ecfd4bc80fc"
      }
    ],
    "_id": "6a09cf8ef5281ecfd4bc80fb"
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
            "_id": "6a09cf8ef5281ecfd4bc8100"
          },
          {
            "name": "Venky",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc8101"
          },
          {
            "name": "Nandy",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc8102"
          },
          {
            "name": "Rena",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc8103"
          }
        ],
        "_id": "6a09cf8ef5281ecfd4bc80ff"
      }
    ],
    "_id": "6a09cf8ef5281ecfd4bc80fe"
  },
  {
    "name": "Music",
    "order": 4,
    "roles": [
      {
        "title": "Music",
        "order": 1,
        "layoutType": "block",
        "entries": [
          {
            "name": "Soni",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc8106"
          }
        ],
        "_id": "6a09cf8ef5281ecfd4bc8105"
      }
    ],
    "_id": "6a09cf8ef5281ecfd4bc8104"
  },
  {
    "name": "Special Thanks",
    "order": 5,
    "roles": [
      {
        "title": "Thanks",
        "order": 1,
        "layoutType": "block",
        "entries": [
          {
            "name": "Q",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc8109"
          },
          {
            "name": "JJ",
            "type": "text",
            "flagged": false,
            "_id": "6a09cf8ef5281ecfd4bc810a"
          }
        ],
        "_id": "6a09cf8ef5281ecfd4bc8108"
      }
    ],
    "_id": "6a09cf8ef5281ecfd4bc8107"
  }
]

const defaultProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: DEFAULT_TEMPLATE as any,
  totalHeightPx: 0,
  scrollSpeed: 200,
  fps: 30,
  departments: SAMPLE_DATA,
  departmentOverrides: [],
  roleOverrides: [],
  entryOverrides: [],
  sequences: [],
  freeElements: [],
  layerOrder: [],
};

const mergedtemplate = mergeTemplate({
  "name": "Classic Cinema",
  "description": "Traditional white-on-black cinema credits",
  "genre": "classic",
  "fonts": {
    "departmentHeader": {
      "isValidated": false,
      "fontSize": 56,
      "fontWeight": 700,
      "fontFamily": "Times New Roman",
      "fontStyle": "normal",
      "gradientColors": [],
      "_id": "6a09cf3a04607ae1baf14c23"
    },
    "roleTitle": {
      "isValidated": false,
      "fontSize": 42,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "italic",
      "gradientColors": [],
      "_id": "6a09cf3a04607ae1baf14c24"
    },
    "entryName": {
      "isValidated": false,
      "fontSize": 38,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "normal",
      "gradientColors": [],
      "_id": "6a09cf3a04607ae1baf14c25"
    },
    "characterName": {
      "isValidated": false,
      "fontSize": 34,
      "fontWeight": 400,
      "fontFamily": "Times New Roman",
      "fontStyle": "italic",
      "gradientColors": [],
      "_id": "6a09cf3a04607ae1baf14c26"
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
  "createdAt": {
    "$date": "2026-05-17T14:22:50.897Z"
  },
  "updatedAt": {
    "$date": "2026-05-17T14:22:50.897Z"
  },
  "__v": 0
} as any, {
        "colors": {
          "background": "#804040"
        }
      } as any);

const textProps = {
  creditId: "6a09cf7a04607ae1baf14c59",
  templateId: '6a09cf3a04607ae1baf14c22',
  departments: SAMPLE_DATA,
  template: mergedtemplate,
  totalHeightPx: 0,
  scrollSpeed: 0,
  columns: 1,
  fps: 30,
  departmentOverrides: [],
  entryOverrides: [],
  roleOverrides: [],
  sequences: [
        {
          "id": "be1a4c5a-4962-48ab-832b-3b224b85bca3",
          "type": "scroll",
          "durationInSeconds": 50.5,
          "label": "Credits Roll",
          "sequenceOverrides": {
            "textElements": [],
            "freeElements": [],
            "_id":"6a09cf7a04607ae1baf14c5e"
          }
        }
      ],
  "freeElements": [
        {
          "id": "6a0ab7e06847731088298b54",
          "type": "image",
          "url": "https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/uploads/1779027940823-6ct3le.png",
          "x": 858,
          "y": 1021,
          "fixed": false,
          "animationType": "none",
          "speed": 45,
          "iteration": "infinite",
          "startTime": 0,
          "durationInSeconds": 50.5
        },
        {
          "id": "6a0ab9edf08d9172245c4b92",
          "type": "image",
          "url": "https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/uploads/1779027940823-6ct3le.png",
          "x": 859,
          "y": 1243,
          "fixed": false,
          "animationType": "none",
          "speed": 45,
          "iteration": "infinite",
          "startTime": 0,
          "durationInSeconds": 50
        }
      ],
  "layerOrder": [
        "6a0ab7e06847731088298b54",
        "sequences",
        "6a0ab9edf08d9172245c4b92"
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
          const seqs: Array<{ durationInSeconds: number }> | undefined = props.sequences;
          // Sequences is a required, non-empty invariant since the legacy
          // credit-height-driven render path was retired.
          if (!seqs || seqs.length === 0) {
            throw new Error('SequenceTimeline requires non-empty sequences[] — legacy no-sequence path was retired');
          }
          const totalSec = seqs.reduce((s, seg) => s + seg.durationInSeconds, 0);
          const res = (props.template as any)?.layout?.resolution;
          return {
            durationInFrames: Math.max(1, Math.ceil(totalSec * fps)),
            fps,
            width: res?.width ?? 1920,
            height: res?.height ?? 1080,
          };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
