require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name = 'CanyonNativeCoverage'
  s.version = package.fetch('version')
  s.summary = '向 runner 暴露 React Native JavaScript 覆盖率的 iOS 模拟器模块'
  s.homepage = 'https://github.com/canyon-project/example-midscenejs-react-native'
  s.license = { :type => 'UNLICENSED', :text => '本地私有包，未授权分发。' }
  s.author = 'Canyon Project'
  s.source = { :git => 'https://github.com/canyon-project/example-midscenejs-react-native.git' }
  s.platform = :ios, '15.1'
  s.source_files = 'ios/**/*.mm'
  s.requires_arc = true

  install_modules_dependencies(s)
  s.pod_target_xcconfig = s.to_hash.fetch('pod_target_xcconfig').merge(
    'CANYON_NATIVE_COVERAGE_ENABLED' => '0',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) CANYON_NATIVE_COVERAGE=$(CANYON_NATIVE_COVERAGE_ENABLED)',
  )
end
