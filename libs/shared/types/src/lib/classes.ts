/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type -- constructor types must accept any arguments, and `{}` is the intended default instance type */
export type AbstractConstructor<T = {}> = abstract new (...args: any[]) => T;
export type Constructor<T = {}> = new (...args: any[]) => T;
/* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type -- end of constructor type definitions */
