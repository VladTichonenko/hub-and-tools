Pod::Spec.new do |s|
  s.name           = 'HubWebHandoff'
  s.version        = '1.0.0'
  s.summary        = 'Opens trusted partner links in external apps.'
  s.author         = 'Hub & Tools'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platform       = :ios, '16.4'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '*.swift'
end
