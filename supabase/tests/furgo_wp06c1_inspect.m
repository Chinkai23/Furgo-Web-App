#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
#import <CoreGraphics/CoreGraphics.h>
int main(int argc,char**argv){@autoreleasepool{NSMutableArray*results=[NSMutableArray array];for(int a=1;a<argc;a++){
 NSString*path=[NSString stringWithUTF8String:argv[a]];NSURL*url=[NSURL fileURLWithPath:path];CGImageSourceRef src=CGImageSourceCreateWithURL((__bridge CFURLRef)url,NULL);if(!src)return 2;
 CGImageRef im=CGImageSourceCreateImageAtIndex(src,0,NULL);if(!im)return 3;size_t w=CGImageGetWidth(im),h=CGImageGetHeight(im);unsigned char*buf=calloc(w*h,4);CGColorSpaceRef cs=CGColorSpaceCreateDeviceRGB();CGContextRef ctx=CGBitmapContextCreate(buf,w,h,8,w*4,cs,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);if(!ctx)return 4;
 CGContextSetRGBFillColor(ctx,1,1,1,1);CGContextFillRect(ctx,CGRectMake(0,0,w,h));CGContextDrawImage(ctx,CGRectMake(0,0,w,h),im);
 NSMutableArray*pixels=[NSMutableArray array];for(int i=0;i<4;i++){size_t x=(i%2?3:1)*w/4,y=(i/2?3:1)*h/4,n=(y*w+x)*4;[pixels addObject:@[@(buf[n]),@(buf[n+1]),@(buf[n+2])]];}
 CFDictionaryRef props=CGImageSourceCopyPropertiesAtIndex(src,0,NULL);[results addObject:@{@"file":path.lastPathComponent,@"width":@(w),@"height":@(h),@"type":(__bridge NSString*)CGImageSourceGetType(src),@"properties":(__bridge NSDictionary*)props,@"quadrantRGB":pixels}];CFRelease(props);CGContextRelease(ctx);CGColorSpaceRelease(cs);CGImageRelease(im);CFRelease(src);free(buf);
 }NSError*error=nil;NSData*json=[NSJSONSerialization dataWithJSONObject:results options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:&error];if(!json)return 5;fwrite(json.bytes,1,json.length,stdout);puts("");}return 0;}
