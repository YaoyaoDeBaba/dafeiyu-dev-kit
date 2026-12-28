export declare const multipleOfSix: (n: unknown) => boolean
export declare function checkCharacterGrid(selectedCount: unknown, cols: unknown, rows: unknown): number
export declare function reviewCard(input: {meta: any; summary: any; plan: any; map: any[]; verification: any; budget: number; reason?: string}): {n: number; rows: number; cols: number; budget: number; diff: number; repeats: number[][]; review: string[]; label: string}
export declare function position(map: any[], g: number, originalByInput?: any): string
export declare function reviewAttack(input: {frames: any[]; required: number[]; d1: number[]; d2: number[]; gapSeconds?: number; returnRatio?: number; locked?: number[]}): {gaps: any[]; returns: any[]; near: number[]; allLocked: boolean; visualReviewRequired: boolean}
