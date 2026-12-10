export function bigIntToNumber(value: bigint | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "bigint" ? Number(value) : value;
}

export function serializeProject<T extends Record<string, unknown>>(project: T) {
  return {
    ...project,
    fileSize:
      "fileSize" in project && project.fileSize != null
        ? bigIntToNumber(project.fileSize as bigint)
        : null,
  };
}
