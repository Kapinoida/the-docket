declare module 'ical.js' {
  export class Component {
    constructor(jcal: unknown | string);
    getFirstSubcomponent(name: string): Component | null;
    getAllSubcomponents(name: string): Component[];
    getFirstPropertyValue(name: string): unknown;
    addPropertyWithValue(name: string, value: unknown): void;
    updatePropertyWithValue(name: string, value: unknown): void;
    addSubcomponent(component: Component): void;
    toString(): string;
  }

  export class Time {
    static fromJSDate(date: Date, useUTC?: boolean): Time;
    static now(): Time;
    toJSDate(): Date;
    isDate: boolean;
    type?: string;
  }

  export class Event {
    constructor(component: Component);
    uid: string;
    summary: string;
    description: string;
    location: string;
    startDate: Time;
    endDate: Time;
    duration: Duration;
    isAllDay(): boolean;
    toString(): string;
  }

  export class Duration {
    toSeconds(): number;
  }

  export class RecurIterator {
    next(): Time | null;
  }

  export class Recur {
    static fromString(str: string): Recur;
    iterator(startTime: Time): RecurIterator;
  }

  export function parse(input: string): unknown;
}
