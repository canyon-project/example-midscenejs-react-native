#import <CanyonNativeCoverageSpec/CanyonNativeCoverageSpec.h>
#import <Foundation/Foundation.h>
#import <TargetConditionals.h>

@interface CanyonNativeCoverage : NSObject <NativeCanyonNativeCoverageSpec>
@end

#if TARGET_OS_SIMULATOR
static NSURL *CoverageDirectory(void)
{
  NSURL *applicationSupport = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory
                                                                   inDomains:NSUserDomainMask].firstObject;
  return [applicationSupport URLByAppendingPathComponent:@"native-coverage" isDirectory:YES];
}

static BOOL IsSnapshotFilename(NSString *name)
{
  if (name.length == 0) {
    return NO;
  }
  NSString *pattern = @"\\A(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|checkpoint-[a-z0-9-]{8,80})\\.json\\z";
  return [name rangeOfString:pattern options:NSRegularExpressionSearch].location != NSNotFound;
}

static void WriteCoverageFile(NSString *name, NSString *json, RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject)
{
  NSURL *directory = CoverageDirectory();
  if (directory == nil) {
    reject(@"E_NATIVE_COVERAGE_IO", @"找不到 App 的 Application Support 目录。", nil);
    return;
  }

  NSError *error = nil;
  if (![NSFileManager.defaultManager createDirectoryAtURL:directory
                              withIntermediateDirectories:YES
                                               attributes:nil
                                                    error:&error]) {
    reject(@"E_NATIVE_COVERAGE_IO", @"无法创建覆盖率目录。", error);
    return;
  }

  // 宿主只读取最终文件名，原子替换可避免读取到尚未写完的快照。
  NSURL *destination = [directory URLByAppendingPathComponent:name isDirectory:NO];
  if (![json writeToURL:destination atomically:YES encoding:NSUTF8StringEncoding error:&error]) {
    reject(@"E_NATIVE_COVERAGE_IO", @"无法写入覆盖率文件。", error);
    return;
  }
  resolve(@YES);
}
#endif

@implementation CanyonNativeCoverage

RCT_EXPORT_MODULE(CanyonNativeCoverage)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

#if TARGET_OS_SIMULATOR
- (dispatch_queue_t)methodQueue
{
  static dispatch_queue_t queue;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    queue = dispatch_queue_create("org.canyonjs.native-coverage", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}
#endif

- (void)readRequest:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
#if TARGET_OS_SIMULATOR
  NSURL *directory = CoverageDirectory();
  if (directory == nil) {
    reject(@"E_NATIVE_COVERAGE_IO", @"找不到 App 的 Application Support 目录。", nil);
    return;
  }

  NSURL *request = [directory URLByAppendingPathComponent:@"request.json" isDirectory:NO];
  NSError *error = nil;
  NSString *json = [[NSString alloc] initWithContentsOfURL:request encoding:NSUTF8StringEncoding error:&error];
  if (json != nil) {
    resolve(json);
  } else if ([error.domain isEqualToString:NSCocoaErrorDomain] &&
             (error.code == NSFileNoSuchFileError || error.code == NSFileReadNoSuchFileError)) {
    resolve(@"");
  } else {
    reject(@"E_NATIVE_COVERAGE_IO", @"无法读取覆盖率请求。", error);
  }
#else
  // 真机没有 simctl 沙箱传输，直接禁用文件操作。
  resolve(@"");
#endif
}

- (void)writeReady:(NSString *)json resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
#if TARGET_OS_SIMULATOR
  WriteCoverageFile(@"ready.json", json, resolve, reject);
#else
  resolve(@NO);
#endif
}

- (void)writeSnapshot:(NSString *)name
                 json:(NSString *)json
              resolve:(RCTPromiseResolveBlock)resolve
               reject:(RCTPromiseRejectBlock)reject
{
#if TARGET_OS_SIMULATOR
  if (!IsSnapshotFilename(name)) {
    reject(@"E_NATIVE_COVERAGE_FILENAME", @"覆盖率快照文件名无效。", nil);
    return;
  }
  WriteCoverageFile(name, json, resolve, reject);
#else
  resolve(@NO);
#endif
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeCanyonNativeCoverageSpecJSI>(params);
}

@end
