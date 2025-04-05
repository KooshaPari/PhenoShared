import mongoose, { Document, Schema } from 'mongoose';

// Setting interface
export interface ISetting extends Document {
  key: string;
  value: any;
  category: string;
  description?: string;
  created_at: Date;
  updated_at: Date;
  updated_by?: string;
}

// Setting schema
const SettingSchema: Schema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    updated_by: {
      type: String,
    },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

// Create and export Setting model
export default mongoose.model<ISetting>('Setting', SettingSchema);
