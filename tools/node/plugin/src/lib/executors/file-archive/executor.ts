import { FileBufferArchiver, listFiles, type FileArchiveSource } from '@cybertecpty/node-fs-utils';
import { isBelowWorkspaceRoot, resolveOutputFolder } from '@cybertecpty/nx-utils';
import { joinPathFragments, logger, normalizePath, type PromiseExecutor } from '@nx/devkit';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import type { FileArchiveExecutorOptions } from './schema';

/**
 * Archive a folder, or a target's resolved build output, into a zip or tar.
 *
 * Reads the real file system, so it can run as a cached target after `build`. The archive
 * defaults to a sibling of the folder (`<source>.<format>`) so it can't include itself; an
 * existing archive at the output path is replaced and never added to the new one.
 */
const fileArchiveExecutor: PromiseExecutor<FileArchiveExecutorOptions> = async (
  options,
  context
) => {
  const projectName = context.projectName;

  if (!projectName) {
    logger.error('file-archive must run as a project target.');
    return { success: false };
  }

  const resolved = resolveOutputFolder({
    projectGraph: context.projectGraph,
    projectName,
    explicitFolder: options.source && normalizePath(options.source),
    buildTarget: options.buildTarget,
    hint: 'Set the source option on the archive target.'
  });

  if ('error' in resolved) {
    logger.error(resolved.error);
    return { success: false };
  }

  const source = resolved.folder;
  const format = options.format ?? 'zip';

  if (!isBelowWorkspaceRoot(source)) {
    logger.error(
      'Cannot archive the workspace root or a folder outside it. Set the source option to a subfolder.'
    );
    return { success: false };
  }

  if (
    !existsSync(join(context.root, source)) ||
    !statSync(join(context.root, source)).isDirectory()
  ) {
    logger.error(
      `The folder to archive "${source}" does not exist. Build the project first, or set the source option.`
    );
    return { success: false };
  }

  const archivePath = joinPathFragments(
    options.destination ?? posix.dirname(source),
    options.filename ?? `${posix.basename(source)}.${format}`
  );

  if (!isBelowWorkspaceRoot(archivePath)) {
    logger.error(
      'Cannot write the archive outside the workspace. Change the destination or filename option.'
    );
    return { success: false };
  }

  const entryNames = listFiles(join(context.root, source)).filter(
    entryName => joinPathFragments(source, entryName) !== archivePath
  );

  if (entryNames.length === 0) {
    logger.error(`The folder to archive "${source}" contains no files.`);
    return { success: false };
  }

  // One at a time: opening every file at once fails with EMFILE on a large folder.
  const sources: FileArchiveSource[] = entryNames.map(name => ({
    name,
    content: readFileSync(join(context.root, source, name))
  }));

  const archiver = new FileBufferArchiver(sources);
  const buffer = format === 'tar' ? await archiver.tar({ gzip: false }) : await archiver.zip();

  await mkdir(join(context.root, posix.dirname(archivePath)), { recursive: true });
  await writeFile(join(context.root, archivePath), buffer);

  logger.info(`Archive created: ${archivePath} (${sources.length} files, ${buffer.length} bytes)`);

  return { success: true };
};

export default fileArchiveExecutor;
