import type { ProjectConfiguration } from '@nx/devkit';
import { assertValidProjectType } from './assert-valid-project-type';

const projectWithTags = (...tags: string[]): ProjectConfiguration => ({
  root: 'libs/demo',
  projectType: 'library',
  tags
});

describe('assertValidProjectType', () => {
  it.each(['testing', 'types'])('throws for a type:%s project', type => {
    expect(() => assertValidProjectType(projectWithTags(`type:${type}`))).toThrow(
      `Invalid project type for Signal Store or Signal Store Feature: "${type}". Project type cannot be any of: testing, types`
    );
  });

  it.each(['feature', 'ui', 'utils', 'data-access'])('accepts a type:%s project', type => {
    expect(() => assertValidProjectType(projectWithTags(`type:${type}`))).not.toThrow();
  });

  it('accepts a project with no tags', () => {
    expect(() => assertValidProjectType(projectWithTags())).not.toThrow();
  });

  it('rejects a project when an invalid type is among several tags', () => {
    expect(() => assertValidProjectType(projectWithTags('scope:demo', 'type:types'))).toThrow(
      /"types"/
    );
  });
});
