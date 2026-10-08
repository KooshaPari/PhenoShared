import 'dart:typed_data';

// A manual correction need not pass an AI person-confidence test, but an
// entirely transparent image cannot supply a visible guide.
void validateManualMask(Uint8List rgba,int width,int height){
  if(width<=0||height<=0||rgba.length!=width*height*4){
    throw const FormatException('The corrected guide could not be read. Retry Edit.');
  }
  for(var offset=3;offset<rgba.length;offset+=4){if(rgba[offset]>0)return;}
  throw const FormatException('The corrected guide is empty. Keep part of the person or Reset before saving.');
}
