import mongoose, { Document } from 'mongoose';
export interface ISetting extends Document {
    key: string;
    value: any;
    category: string;
    description?: string;
    created_at: Date;
    updated_at: Date;
    updated_by?: string;
}
declare const _default: mongoose.Model<ISetting, {}, {}, {}, mongoose.Document<unknown, {}, ISetting> & ISetting & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
