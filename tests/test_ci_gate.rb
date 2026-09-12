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
