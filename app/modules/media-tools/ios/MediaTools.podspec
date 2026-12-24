Pod::Spec.new do |s|
  s.name           = 'MediaTools'
  s.version        = '1.0.0'
  s.summary        = 'Frame and audio reader of the I-KIT editor'
  s.license        = 'UNLICENSED'
  s.author         = 'I-KIT'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.swift'
end
