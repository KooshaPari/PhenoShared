require 'yaml'
require 'open3'
require 'minitest/autorun'

class CiGateTest < Minitest::Test
  def setup
    @job = YAML.load_file(File.expand_path('../.github/workflows/ci.yml', __dir__))
               .fetch('jobs').fetch('test')
  end

  def test_gate_runs_even_when_dependency_fails
    assert_equal 'always()', @job.fetch('if')
    assert_equal ['lint'], @job.fetch('needs')
  end

  def test_pinned_runtime_and_credential_free_checkout
    steps = @job.fetch('steps')
    checkout = steps.find { |s| s.fetch('uses', '').start_with?('actions/checkout@') }
    assert_match(/@[0-9a-f]{40}\z/, checkout.fetch('uses'))
    assert_equal false, checkout.fetch('with', {})['persist-credentials']
    runtime = steps.find { |s| s.fetch('uses', '').start_with?('ruby/setup-ruby@') }
    assert_match(/@[0-9a-f]{40}\z/, runtime.fetch('uses'))
    assert_equal '3.3.6', runtime.fetch('with').fetch('ruby-version')
    install = steps.find { |s| s['name'] == 'Install gate test dependency' }
    assert_equal 'gem install minitest --version 5.25.5 --no-document', install.fetch('run')
  end

  %w[success failure cancelled skipped unknown].each do |result|
    define_method("test_detection_#{result}_with_skipped_language_jobs") do
      jobs = YAML.load_file(File.expand_path('../.github/workflows/ci.yml', __dir__)).fetch('jobs')
      step = jobs.fetch('lint').fetch('steps').find { |s| s['name'] == 'Aggregate lint gate' }
      script = step.fetch('run').gsub(/\$\{\{ needs\.([\w-]+)\.result \}\}/) do
        Regexp.last_match(1) == 'detect' ? result : 'skipped'
      end
      output, status = Open3.capture2e('bash', '-e', '-o', 'pipefail', '-c', script)
      assert_equal(result == 'success', status.success?, output)
    end
  end

  %w[success failure cancelled skipped unknown].each do |result|
    define_method("test_lint_#{result}") do
      step = @job.fetch('steps').find { |s| s['name'] == 'Test gate' }
      env = step.fetch('env', {}).transform_values do |value|
        value.gsub('${{ needs.lint.result }}', result)
      end
      output, status = Open3.capture2e(env, 'bash', '--noprofile', '--norc',
                                      '-e', '-o', 'pipefail', '-c', step.fetch('run'))
      assert_equal(result == 'success', status.success?, output)
    end
  end
end
