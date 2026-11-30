/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback } from 'react';
import { ProblemPreset } from '../types';

export type WorkspaceRole = 'owner' | 'collaborator' | 'unauthorized' | 'signed_out';

export interface CloudLessonRecord extends ProblemPreset {
  ownerUid: string;
  ownerEmail: string;
  isTeamEditable: boolean;
  collaboratorEmails: string[];
  lastEditedByEmail: string;
  lastEditedByName: string;
  updatedAtMs: number;
}

export interface TeamMemberRecord {
  id: string;
  email: string;
  name: string;
  role: 'collaborator';
  active: boolean;
  addedByUid: string;
  updatedAtMs: number;
}

export interface CloudWorkspaceSnapshot extends ProblemPreset {
  updatedAtMs: number;
}

const EMPTY_LESSONS: CloudLessonRecord[] = [];
const EMPTY_MEMBERS: TeamMemberRecord[] = [];

export function useCloudWorkspace() {
  const noopAsync = useCallback(async () => null, []);
  const noopVoid = useCallback(async () => {}, []);

  return {
    user: null as { uid: string; email?: string | null; displayName?: string | null } | null,
    authLoading: false,
    roleLoading: false,
    userRole: 'owner' as WorkspaceRole,
    cloudLessons: EMPTY_LESSONS,
    teamMembers: EMPTY_MEMBERS,
    cloudWorkspace: null as CloudWorkspaceSnapshot | null,
    workspaceLoaded: true,
    cloudReady: false,
    isSyncing: false,
    lastSyncedAtMs: null as number | null,
    saveCloudLesson: noopAsync as (
      preset: ProblemPreset,
      opts?: { isTeamEditable?: boolean; forceNew?: boolean }
    ) => Promise<CloudLessonRecord | null>,
    deleteCloudLesson: noopVoid as (lessonId: string) => Promise<void>,
    toggleLessonTeamShare: noopVoid as (lesson: CloudLessonRecord) => Promise<void>,
    addTeamMember: noopVoid as (rawEmail: string, rawName: string) => Promise<void>,
    toggleTeamMemberActive: noopVoid as (member: TeamMemberRecord) => Promise<void>,
    removeTeamMember: noopVoid as (member: TeamMemberRecord) => Promise<void>,
    syncActiveWorkspaceToCloud: noopVoid as (preset: ProblemPreset) => Promise<void>
  };
}
