# Water Schedule JSON Schema Documentation

## Overview

The water schedule is stored as a JSON object in the `water_start_times` column of the `controllers` table. This schema defines the watering programs for each day of the week.

## Schema Structure

```typescript
type WaterSchedule = {
  [day: string]: WaterProgram[];
};

interface WaterProgram {
  program: 'A' | 'B' | 'C' | 'D';
  startTime: string;
  duration: number;
}
```

## Field Descriptions

### WaterSchedule (Root Object)

The root object uses day names as keys, with each day containing an array of water programs.

- **Keys**: Day names (e.g., "Sunday", "Monday", "Tuesday", etc.)
- **Values**: Array of `WaterProgram` objects
- **Constraints**:
  - Maximum 4 programs per day
  - Each program (A, B, C, D) can only appear once per day

### WaterProgram Object

Each water program contains the following fields:

#### `program` (string, required)

The program identifier.

- **Type**: String literal union
- **Allowed Values**: "A" | "B" | "C" | "D"
- **Description**: Identifies which irrigation program to run
- **Example**: `"A"`

#### `startTime` (string, required)

The time of day when the program should start.

- **Type**: String
- **Format**: 24-hour time format (HH:mm)
- **Example**: `"06:00"`, `"18:30"`

#### `duration` (number, required)

The length of time the program should run.

- **Type**: Number (integer)
- **Unit**: Minutes
- **Minimum**: 1
- **Example**: `15`, `30`, `45`

## Example Data

### Empty Schedule

```json
{}
```

### Single Day with One Program

```json
{
  "Monday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    }
  ]
}
```

### Multiple Days with Multiple Programs

```json
{
  "Sunday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    },
    {
      "program": "B",
      "startTime": "18:00",
      "duration": 20
    }
  ],
  "Monday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    }
  ],
  "Wednesday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    },
    {
      "program": "C",
      "startTime": "12:00",
      "duration": 10
    }
  ],
  "Friday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    },
    {
      "program": "B",
      "startTime": "18:00",
      "duration": 20
    }
  ]
}
```

### Maximum Programs Per Day

```json
{
  "Tuesday": [
    {
      "program": "A",
      "startTime": "06:00",
      "duration": 15
    },
    {
      "program": "B",
      "startTime": "09:00",
      "duration": 20
    },
    {
      "program": "C",
      "startTime": "12:00",
      "duration": 10
    },
    {
      "program": "D",
      "startTime": "18:00",
      "duration": 25
    }
  ]
}
```

## Business Rules

1. **Maximum Programs Per Day**: A maximum of 4 programs (A, B, C, D) can be scheduled for any single day.

2. **Unique Programs Per Day**: Each program identifier (A, B, C, D) can only appear once per day. You cannot have two "Program A" entries on the same day.

3. **Optional Days**: Days without any scheduled programs are simply omitted from the JSON object.

4. **Time Format**: Start times must be in 24-hour format (HH:mm) for consistency.

5. **Duration**: Duration is always specified in minutes and must be a positive integer.

## Database Storage

- **Table**: `controllers`
- **Column**: `water_start_times`
- **Type**: JSONB
- **Nullable**: Yes (null or {} indicates no schedule)

## Usage in Reports

When generating reports or displaying water schedules, you can:

1. **Iterate by Day**: Loop through days of the week and check if each day exists in the schedule
2. **Iterate by Program**: Loop through the object entries to get all scheduled programs
3. **Filter by Day**: Access specific day schedules using `schedule["Monday"]`
4. **Count Programs**: Count the length of the array for each day

### Example TypeScript Usage

```typescript
import { WaterSchedule, WaterProgram } from '../types/waterSchedule';

const schedule: WaterSchedule = {
  "Monday": [
    { program: "A", startTime: "06:00", duration: 15 }
  ],
  "Wednesday": [
    { program: "A", startTime: "06:00", duration: 15 },
    { program: "B", startTime: "18:00", duration: 20 }
  ]
};

const mondayPrograms = schedule["Monday"] || [];

const allDays = Object.keys(schedule);

const totalPrograms = Object.values(schedule).reduce(
  (sum, programs) => sum + programs.length,
  0
);
```

## Validation Rules

When working with water schedules, ensure:

- Program identifiers are uppercase letters A, B, C, or D
- Start times are valid 24-hour time strings
- Durations are positive integers
- No duplicate programs exist for the same day
- No more than 4 programs are scheduled per day
- Day names match the standard day format (Sunday, Monday, etc.)
